import json
import logging
import threading
import time
import uuid
from collections import Counter
from datetime import datetime, timezone

from fastapi import APIRouter, Request
from starlette.middleware.base import BaseHTTPMiddleware

from app.integration_routes import get_provider_metrics


logger = logging.getLogger("operational_genius")
logger.setLevel(logging.INFO)

if not logger.handlers:
    handler = logging.StreamHandler()
    handler.setFormatter(logging.Formatter("%(message)s"))
    logger.addHandler(handler)

START_TIME = time.time()
LOCK = threading.Lock()
MAX_TRACKED_PATHS = 100

METRICS = {
    "total_requests": 0,
    "total_errors": 0,
    "total_latency_ms": 0.0,
    "status_codes": Counter(),
    "paths": Counter(),
    "ai_calls": Counter()
}


def record_ai_event(event):
    allowed = {"success", "unavailable", "disabled", "not_configured"}
    if event not in allowed:
        return
    with LOCK:
        METRICS["ai_calls"][event] += 1


def get_metrics():
    with LOCK:
        requests = METRICS["total_requests"]
        errors = METRICS["total_errors"]
        return {
            "service": "Operational Genius",
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "uptime_seconds": round(time.time() - START_TIME, 2),
            "requests": {
                "total": requests,
                "errors": errors,
                "error_rate_percent": round(errors / requests * 100, 2) if requests else 0,
                "average_latency_ms": round(METRICS["total_latency_ms"] / requests, 2) if requests else 0,
                "status_codes": dict(METRICS["status_codes"]),
                "paths": dict(METRICS["paths"])
            },
            "ai_calls": dict(METRICS["ai_calls"])
        }


class ObservabilityMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        started = time.perf_counter()
        status_code = 500
        request_id = uuid.uuid4().hex
        request.state.request_id = request_id

        try:
            response = await call_next(request)
            status_code = response.status_code
            response.headers["X-Request-ID"] = request_id
            return response
        except Exception as exc:
            logger.error(json.dumps({
                "event": "request_exception",
                "request_id": request_id,
                "path": request.url.path,
                "error_type": type(exc).__name__,
                "timestamp": datetime.now(timezone.utc).isoformat()
            }))
            raise
        finally:
            latency = (time.perf_counter() - started) * 1000
            path = request.url.path
            with LOCK:
                METRICS["total_requests"] += 1
                METRICS["total_latency_ms"] += latency
                METRICS["status_codes"][str(status_code)] += 1
                if path in METRICS["paths"] or len(METRICS["paths"]) < MAX_TRACKED_PATHS:
                    METRICS["paths"][path] += 1
                else:
                    METRICS["paths"]["_other"] += 1
                if status_code >= 500:
                    METRICS["total_errors"] += 1

            logger.info(json.dumps({
                "event": "http_request",
                "request_id": request_id,
                "method": request.method,
                "path": path,
                "status_code": status_code,
                "latency_ms": round(latency, 2),
                "timestamp": datetime.now(timezone.utc).isoformat()
            }))


router = APIRouter(prefix="/api/v1/observability", tags=["Observability"])


@router.get("/health")
def observability_health():
    return {
        "service": "Operational Genius",
        "status": "healthy",
        "checked_at": datetime.now(timezone.utc).isoformat()
    }


@router.get("/readiness")
def observability_readiness():
    return {
        "status": "ready",
        "monitoring": "active",
        "checked_at": datetime.now(timezone.utc).isoformat()
    }


@router.get("/metrics")
def observability_metrics():
    return get_metrics()


@router.get("/providers")
def provider_metrics():
    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "scope": "in-memory process-local counters; reset on restart",
        "providers": get_provider_metrics()
    }
