
from datetime import datetime, timezone

from fastapi import HTTPException
from .integration_routes import search_locations, get_weather, get_route
from .reliability import evaluate_context_freshness


def now_utc():
    return datetime.now(timezone.utc).isoformat()


def resolve_city(city):
    if not city or city.strip().lower() in {"unknown", "none", "n/a"}:
        return {
            "status": "unavailable",
            "reason": "Location is missing from shipment record."
        }

    try:
        result = search_locations(city.strip())
        locations = result.get("locations", [])

        exact = [
            item for item in locations
            if (item.get("name") or "").strip().lower() == city.strip().lower()
        ]

        if len(exact) == 1:
            selected = exact[0]
        elif len(exact) > 1:
            return {
                "status": "ambiguous",
                "query": city,
                "candidates": exact[:5]
            }
        elif len(locations) == 1:
            selected = locations[0]
        else:
            return {
                "status": "ambiguous" if locations else "unavailable",
                "query": city,
                "candidates": locations[:5]
            }

        return {
            "status": "available",
            "source": result.get("source"),
            "retrieved_at": result.get("retrieved_at"),
            "location": selected
        }

    except HTTPException as exc:
        return {
            "status": "unavailable",
            "reason": str(exc.detail)
        }
    except Exception as exc:
        return {
            "status": "unavailable",
            "reason": type(exc).__name__
        }


def build_live_shipment_context(origin, destination):
    context = {
        "context_generated_at": now_utc(),
        "data_type": "external_live_context",
        "origin": resolve_city(origin),
        "destination": resolve_city(destination),
        "weather": {"status": "unavailable"},
        "route": {"status": "unavailable"}
    }

    destination_info = context["destination"]
    origin_info = context["origin"]

    if destination_info.get("status") == "available":
        location = destination_info["location"]
        try:
            weather = get_weather(
                float(location["latitude"]),
                float(location["longitude"])
            )
            context["weather"] = {
                "status": "available",
                **weather
            }
        except HTTPException as exc:
            context["weather"] = {
                "status": "unavailable",
                "reason": str(exc.detail)
            }
        except Exception as exc:
            context["weather"] = {
                "status": "unavailable",
                "reason": type(exc).__name__
            }

    if (
        origin_info.get("status") == "available"
        and destination_info.get("status") == "available"
    ):
        start = origin_info["location"]
        end = destination_info["location"]

        try:
            route = get_route(
                float(start["latitude"]),
                float(start["longitude"]),
                float(end["latitude"]),
                float(end["longitude"])
            )
            context["route"] = {
                "status": "available",
                **route
            }
        except HTTPException as exc:
            context["route"] = {
                "status": "unavailable",
                "reason": str(exc.detail)
            }
        except Exception as exc:
            context["route"] = {
                "status": "unavailable",
                "reason": type(exc).__name__
            }

    context['freshness'] = evaluate_context_freshness(context)
    return context
