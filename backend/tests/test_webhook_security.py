import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException

from app import integration_routes


class FakeRequest:
    def __init__(self, body, headers=None):
        self._body = body
        self.headers = headers or {}

    async def body(self):
        return self._body


class WebhookSecurityTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.webhook_file = Path(self.temp_dir.name) / "events.jsonl"
        self.file_patch = patch.object(integration_routes, "WEBHOOK_FILE", self.webhook_file)
        self.file_patch.start()
        self.env_patch = patch.dict(os.environ, {"WEBHOOK_SECRET_CARRIER": "shared-test-secret"})
        self.env_patch.start()
        self.auth_patch = patch.object(integration_routes, "verify_reviewer")
        self.verify_reviewer = self.auth_patch.start()

    async def asyncTearDown(self):
        self.auth_patch.stop()
        self.env_patch.stop()
        self.file_patch.stop()
        self.temp_dir.cleanup()

    def request(self, body=b'{"event":"shipment.updated"}', token="shared-test-secret", content_type="application/json"):
        headers = {"content-type": content_type, "content-length": str(len(body))}
        if token is not None:
            headers["X-Webhook-Token"] = token
        return FakeRequest(body, headers)

    async def test_valid_provider_token_stores_json_event(self):
        result = await integration_routes.receive_webhook("carrier", self.request())
        self.assertTrue(result["stored"])
        stored = json.loads(self.webhook_file.read_text().strip())
        self.assertEqual(stored["provider"], "carrier")
        self.assertEqual(stored["payload"]["event"], "shipment.updated")

    async def test_missing_provider_secret_fails_closed(self):
        with patch.dict(os.environ, {}, clear=True):
            with self.assertRaises(HTTPException) as caught:
                await integration_routes.receive_webhook("carrier", self.request())
        self.assertEqual(caught.exception.status_code, 503)

    async def test_invalid_token_is_rejected(self):
        with self.assertRaises(HTTPException) as caught:
            await integration_routes.receive_webhook("carrier", self.request(token="wrong"))
        self.assertEqual(caught.exception.status_code, 401)
        self.assertFalse(self.webhook_file.exists())

    async def test_oversized_payload_is_rejected_before_json_parsing(self):
        body = b"x" * (integration_routes.WEBHOOK_MAX_BYTES + 1)
        with self.assertRaises(HTTPException) as caught:
            await integration_routes.receive_webhook("carrier", self.request(body=body))
        self.assertEqual(caught.exception.status_code, 413)
        self.assertFalse(self.webhook_file.exists())

    async def test_non_json_content_type_is_rejected(self):
        with self.assertRaises(HTTPException) as caught:
            await integration_routes.receive_webhook(
                "carrier", self.request(content_type="text/plain")
            )
        self.assertEqual(caught.exception.status_code, 415)

    async def test_invalid_provider_name_is_rejected(self):
        with self.assertRaises(HTTPException) as caught:
            await integration_routes.receive_webhook("../carrier", self.request())
        self.assertEqual(caught.exception.status_code, 400)

    async def test_invalid_json_is_rejected(self):
        with self.assertRaises(HTTPException) as caught:
            await integration_routes.receive_webhook("carrier", self.request(body=b"{"))
        self.assertEqual(caught.exception.status_code, 400)
        self.assertFalse(self.webhook_file.exists())

    async def test_webhook_event_listing_requires_reviewer_authentication(self):
        self.verify_reviewer.side_effect = HTTPException(status_code=401)
        with self.assertRaises(HTTPException) as caught:
            integration_routes.get_webhook_events(reviewer_token=None)
        self.assertEqual(caught.exception.status_code, 401)


if __name__ == "__main__":
    unittest.main()
