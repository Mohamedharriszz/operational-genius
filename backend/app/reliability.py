
from datetime import datetime, timezone


def classify_freshness(timestamp, max_age_seconds, now=None):
    if not timestamp:
        return {
            "status": "unknown",
            "age_seconds": None
        }

    try:
        observed = datetime.fromisoformat(
            str(timestamp).replace("Z", "+00:00")
        )

        if observed.tzinfo is None:
            observed = observed.replace(tzinfo=timezone.utc)

        current = now or datetime.now(timezone.utc)
        age = (current - observed).total_seconds()

        if age < 0:
            return {
                "status": "unknown",
                "age_seconds": None
            }

        return {
            "status": (
                "fresh" if age <= max_age_seconds else "stale"
            ),
            "age_seconds": round(age, 2),
            "max_age_seconds": max_age_seconds
        }

    except (ValueError, TypeError, OverflowError):
        return {
            "status": "unknown",
            "age_seconds": None
        }


def evaluate_context_freshness(context):
    weather = context.get("weather", {})
    route = context.get("route", {})

    weather_time = weather.get("retrieved_at")
    route_time = route.get("retrieved_at")

    return {
        "weather": classify_freshness(
            weather_time,
            max_age_seconds=7200
        ),
        "route": classify_freshness(
            route_time,
            max_age_seconds=86400
        ),
        "note": (
            "Freshness is based on retrieval timestamps, not proof "
            "of provider observation freshness or live traffic."
        )
    }
