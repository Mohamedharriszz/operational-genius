
from datetime import datetime, timezone
from pathlib import Path
import json

import requests
from fastapi import APIRouter, HTTPException, Request, Query

router = APIRouter(prefix="/api/v1/integrations", tags=["Integrations"])

APP_DIR = Path(__file__).resolve().parent
WEBHOOK_FILE = APP_DIR / "webhook_events.jsonl"

TIMEOUT = 15
WEATHER_CACHE_TTL_SECONDS = 300
_weather_cache = {}
_WEATHER_RATE_LIMIT_COOLDOWN_SECONDS = 300
_weather_rate_limited_until = 0.0


def utc_now():
    return datetime.now(timezone.utc).isoformat()



def external_get(url, params=None):
    import time

    max_attempts = 3
    last_error = None

    for attempt in range(max_attempts):
        try:
            response = requests.get(
                url,
                params=params,
                timeout=TIMEOUT,
                headers={"User-Agent": "OperationalGenius/1.0"}
            )

            # Do not retry rate limits: repeated requests can extend throttling.
            if response.status_code == 429:
                raise HTTPException(
                    status_code=503,
                    detail="Weather provider rate limit reached; retry later"
                )

            # Retry temporary upstream server failures only.
            if response.status_code >= 500:
                if attempt < max_attempts - 1:
                    time.sleep(0.5 * (2 ** attempt))
                    continue

            response.raise_for_status()

            try:
                return response.json()
            except ValueError:
                raise HTTPException(
                    status_code=502,
                    detail="Invalid response from external provider"
                )

        except requests.Timeout as exc:
            last_error = exc
            if attempt < max_attempts - 1:
                time.sleep(0.5 * (2 ** attempt))
                continue
            raise HTTPException(
                status_code=504,
                detail="External provider timed out after retries"
            )

        except requests.ConnectionError as exc:
            last_error = exc
            if attempt < max_attempts - 1:
                time.sleep(0.5 * (2 ** attempt))
                continue
            raise HTTPException(
                status_code=502,
                detail="External provider connection failed after retries"
            )

        except requests.HTTPError as exc:
            status = (
                exc.response.status_code
                if exc.response is not None else 502
            )

            if status == 429 or status >= 500:
                if attempt < max_attempts - 1:
                    time.sleep(0.5 * (2 ** attempt))
                    continue

            raise HTTPException(
                status_code=502,
                detail=f"External provider returned HTTP {status} after retries"
            )

        except requests.RequestException:
            raise HTTPException(
                status_code=502,
                detail="External provider request failed"
            )

    raise HTTPException(
        status_code=502,
        detail="External provider request failed after retries"
    )


@router.get("")
def list_integrations():
    return {
        "integrations": [
            {
                "name": "Open-Meteo Weather",
                "type": "live_external_api",
                "status": "available",
                "description": "Live weather data; no API key required."
            },
            {
                "name": "Open-Meteo Geocoding",
                "type": "live_external_api",
                "status": "available",
                "description": "Live city and location search."
            },
            {
                "name": "OSRM Routing",
                "type": "public_external_service",
                "status": "development",
                "description": "Public routing service; no API key required. No production SLA."
            },
            {
                "name": "Shipment CSV",
                "type": "file_ingestion",
                "status": "available",
                "description": "Shipment records imported into the database."
            },
            {
                "name": "Demo ERP",
                "type": "simulated",
                "status": "demo",
                "description": "Simulated ERP; not connected to a real company."
            },
            {
                "name": "Carrier Webhooks",
                "type": "demo_webhook_receiver",
                "status": "demo",
                "description": "Demonstration receiver; sender authentication is not yet implemented."
            }
        ],
        "checked_at": utc_now()
    }


@router.get("/weather")
def get_weather(latitude: float = 13.0827, longitude: float = 80.2707):
    if not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
        raise HTTPException(status_code=400, detail="Invalid coordinates")

    global _weather_rate_limited_until
    cache_key = (round(latitude, 4), round(longitude, 4))
    now = datetime.now(timezone.utc).timestamp()
    cached = _weather_cache.get(cache_key)

    if cached and now - cached["cached_at"] < WEATHER_CACHE_TTL_SECONDS:
        data = cached["data"]
    else:
        if now < _weather_rate_limited_until:
            raise HTTPException(
                status_code=503,
                detail="Weather provider rate limit cooldown active; retry later",
                headers={"Retry-After": str(int(_weather_rate_limited_until - now))}
            )
        try:
            data = external_get(
            "https://api.open-meteo.com/v1/forecast",
            {
                "latitude": latitude,
                "longitude": longitude,
                "current": (
                    "temperature_2m,relative_humidity_2m,"
                    "precipitation,wind_speed_10m"
                ),
                "timezone": "auto"
            }
            )
        except HTTPException as exc:
            if exc.status_code == 503 and "rate limit" in str(exc.detail).lower():
                _weather_rate_limited_until = now + _WEATHER_RATE_LIMIT_COOLDOWN_SECONDS
                raise HTTPException(
                    status_code=503,
                    detail="Weather provider rate limit cooldown active; retry later",
                    headers={"Retry-After": str(_WEATHER_RATE_LIMIT_COOLDOWN_SECONDS)}
                )
            raise
        if data.get("current"):
            _weather_cache[cache_key] = {"cached_at": now, "data": data}

    if not data.get("current"):
        raise HTTPException(status_code=502, detail="Weather data unavailable")

    return {
        "source": "Open-Meteo",
        "data_type": "live_external_data",
        "retrieved_at": utc_now(),
        "location": {"latitude": latitude, "longitude": longitude},
        "weather": data["current"],
        "units": data.get("current_units", {})
    }


@router.get("/locations/search")
def search_locations(name: str = Query(..., min_length=2, max_length=100)):
    data = external_get(
        "https://geocoding-api.open-meteo.com/v1/search",
        {"name": name, "count": 10, "language": "en", "format": "json"}
    )

    results = [
        {
            "name": item.get("name"),
            "country": item.get("country"),
            "admin1": item.get("admin1"),
            "latitude": item.get("latitude"),
            "longitude": item.get("longitude"),
            "timezone": item.get("timezone")
        }
        for item in data.get("results", [])
    ]

    return {
        "source": "Open-Meteo Geocoding",
        "data_type": "live_external_data",
        "retrieved_at": utc_now(),
        "query": name,
        "count": len(results),
        "locations": results
    }


@router.get("/routes")
def get_route(
    start_lat: float,
    start_lon: float,
    end_lat: float,
    end_lon: float
):
    coordinates = [start_lat, start_lon, end_lat, end_lon]

    if not all(map(lambda x: -90 <= x <= 90, [start_lat, end_lat])):
        raise HTTPException(status_code=400, detail="Invalid latitude")
    if not all(map(lambda x: -180 <= x <= 180, [start_lon, end_lon])):
        raise HTTPException(status_code=400, detail="Invalid longitude")

    url = (
        "https://router.project-osrm.org/route/v1/driving/"
        f"{start_lon},{start_lat};{end_lon},{end_lat}"
    )

    data = external_get(
        url,
        {"overview": "false", "steps": "false"}
    )

    routes = data.get("routes", [])
    if data.get("code") != "Ok" or not routes:
        raise HTTPException(status_code=404, detail="No route found")

    route = routes[0]

    return {
        "source": "OSRM public routing service",
        "data_type": "live_external_route_estimate",
        "retrieved_at": utc_now(),
        "provider_notice": "Public demo service; not guaranteed for production use.",
        "distance_km": round(route["distance"] / 1000, 2),
        "duration_minutes": round(route["duration"] / 60, 1),
        "start": {"latitude": start_lat, "longitude": start_lon},
        "end": {"latitude": end_lat, "longitude": end_lon}
    }


@router.post("/webhooks/{provider}")
async def receive_webhook(provider: str, request: Request):
    try:
        payload = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON payload")

    event = {
        "provider": provider,
        "received_at": utc_now(),
        "payload": payload
    }

    try:
        with WEBHOOK_FILE.open("a", encoding="utf-8") as file:
            file.write(json.dumps(event, ensure_ascii=False) + "\n")
    except OSError:
        raise HTTPException(status_code=500, detail="Could not store webhook event")

    return {
        "message": "Webhook event received",
        "stored": True,
        "provider": provider,
        "received_at": event["received_at"]
    }


@router.get("/webhooks/events")
def get_webhook_events():
    if not WEBHOOK_FILE.exists():
        return {"events": [], "count": 0}

    events = []
    with WEBHOOK_FILE.open("r", encoding="utf-8") as file:
        for line in file:
            try:
                events.append(json.loads(line))
            except json.JSONDecodeError:
                continue

    recent = events[-100:]
    return {"events": recent, "count": len(recent)}
