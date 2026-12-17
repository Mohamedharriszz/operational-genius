import unittest
from unittest.mock import Mock, patch

import requests
from fastapi import HTTPException

from app import integration_routes


class ExternalProviderResilienceTests(unittest.TestCase):
    @patch("app.integration_routes.requests.get")
    def test_rate_limit_is_not_retried(self, mock_get):
        response = Mock()
        response.status_code = 429
        mock_get.return_value = response

        with self.assertRaises(HTTPException) as caught:
            integration_routes.external_get("https://provider.example/data")

        self.assertEqual(caught.exception.status_code, 503)
        self.assertEqual(mock_get.call_count, 1)

    @patch("time.sleep")
    @patch("app.integration_routes.requests.get")
    def test_temporary_server_error_retries_then_recovers(self, mock_get, _sleep):
        unavailable = Mock(status_code=503)
        healthy = Mock(status_code=200)
        healthy.json.return_value = {"ok": True}
        mock_get.side_effect = [unavailable, healthy]

        result = integration_routes.external_get("https://provider.example/data")

        self.assertEqual(result, {"ok": True})
        self.assertEqual(mock_get.call_count, 2)

    @patch("time.sleep")
    @patch("app.integration_routes.requests.get")
    def test_timeout_retries_then_recovers(self, mock_get, _sleep):
        healthy = Mock(status_code=200)
        healthy.json.return_value = {"ok": True}
        mock_get.side_effect = [requests.Timeout(), healthy]

        result = integration_routes.external_get("https://provider.example/data")

        self.assertEqual(result, {"ok": True})
        self.assertEqual(mock_get.call_count, 2)

    @patch("time.sleep")
    @patch("app.integration_routes.requests.get")
    def test_repeated_server_failure_returns_gateway_error(self, mock_get, _sleep):
        responses = []
        for _ in range(3):
            response = Mock(status_code=503)
            response.raise_for_status.side_effect = requests.HTTPError(
                "upstream unavailable", response=response
            )
            responses.append(response)
        mock_get.side_effect = responses

        with self.assertRaises(HTTPException) as caught:
            integration_routes.external_get("https://provider.example/data")

        self.assertEqual(caught.exception.status_code, 502)
        self.assertEqual(mock_get.call_count, 3)

    @patch("app.integration_routes.external_get")
    def test_weather_uses_recent_cache(self, mock_external_get):
        previous_cache = integration_routes._weather_cache.copy()
        previous_cooldown = integration_routes._weather_rate_limited_until
        try:
            integration_routes._weather_cache.clear()
            integration_routes._weather_rate_limited_until = 0
            mock_external_get.return_value = {
                "current": {"temperature_2m": 25.0},
                "current_units": {"temperature_2m": "°C"},
            }

            first = integration_routes.get_weather(13.0827, 80.2707)
            second = integration_routes.get_weather(13.0827, 80.2707)

            self.assertEqual(first["weather"]["temperature_2m"], 25.0)
            self.assertEqual(second["weather"]["temperature_2m"], 25.0)
            mock_external_get.assert_called_once()
        finally:
            integration_routes._weather_cache.clear()
            integration_routes._weather_cache.update(previous_cache)
            integration_routes._weather_rate_limited_until = previous_cooldown

    @patch("app.integration_routes.external_get")
    def test_weather_rate_limit_enters_cooldown_without_repeat_call(self, mock_external_get):
        previous_cache = integration_routes._weather_cache.copy()
        previous_cooldown = integration_routes._weather_rate_limited_until
        try:
            integration_routes._weather_cache.clear()
            integration_routes._weather_rate_limited_until = 0
            mock_external_get.side_effect = HTTPException(
                status_code=503,
                detail="Weather provider rate limit reached; retry later",
            )

            with self.assertRaises(HTTPException) as first:
                integration_routes.get_weather(13.0827, 80.2707)
            with self.assertRaises(HTTPException) as second:
                integration_routes.get_weather(13.0827, 80.2707)

            self.assertEqual(first.exception.status_code, 503)
            self.assertEqual(second.exception.status_code, 503)
            self.assertEqual(mock_external_get.call_count, 1)
        finally:
            integration_routes._weather_cache.clear()
            integration_routes._weather_cache.update(previous_cache)
            integration_routes._weather_rate_limited_until = previous_cooldown


    @patch("app.integration_routes.external_get")
    def test_osrm_failure_is_isolated_from_weather_provider(self, mock_external_get):
        previous_cache = integration_routes._weather_cache.copy()
        previous_cooldown = integration_routes._weather_rate_limited_until
        try:
            integration_routes._weather_cache.clear()
            integration_routes._weather_rate_limited_until = 0
            mock_external_get.side_effect = [
                HTTPException(status_code=503, detail="External provider rate limit reached; retry later"),
                {
                    "current": {"temperature_2m": 26.0},
                    "current_units": {"temperature_2m": "°C"},
                },
            ]

            with self.assertRaises(HTTPException) as route_error:
                integration_routes.get_route(13.0827, 80.2707, 12.9716, 77.5946)

            weather = integration_routes.get_weather(13.0827, 80.2707)
            self.assertEqual(route_error.exception.status_code, 503)
            self.assertEqual(weather["weather"]["temperature_2m"], 26.0)
            self.assertEqual(mock_external_get.call_count, 2)
        finally:
            integration_routes._weather_cache.clear()
            integration_routes._weather_cache.update(previous_cache)
            integration_routes._weather_rate_limited_until = previous_cooldown

    @patch("app.integration_routes.requests.get")
    def test_provider_telemetry_records_failure(self, mock_get):
        response = Mock(status_code=429)
        mock_get.return_value = response
        with self.assertRaises(HTTPException):
            integration_routes.external_get(
                "https://provider.example/data", provider="test_provider"
            )
        metrics = integration_routes.get_provider_metrics()["test_provider"]
        self.assertEqual(metrics["requests"], 1)
        self.assertEqual(metrics["failures"], 1)
        self.assertEqual(metrics["last_status"], 503)

    def test_invalid_weather_coordinates_are_rejected(self):
        with self.assertRaises(HTTPException) as caught:
            integration_routes.get_weather(999, 999)
        self.assertEqual(caught.exception.status_code, 400)


if __name__ == "__main__":
    unittest.main()
