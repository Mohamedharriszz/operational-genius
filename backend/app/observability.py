import json
import logging
import threading
import time
import uuid
from collections import Counter
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, HTTPException, Query, Request
from sqlalchemy import case, func
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.concurrency import run_in_threadpool

from app.integration_routes import get_provider_metrics
from app.database import SessionLocal, engine
from app.models import ApiRequestMetric


logger = logging.getLogger("operational_genius")
logger.setLevel(logging.INFO)

if not logger.handlers:
    handler = logging.StreamHandler()
    handler.setFormatter(logging.Formatter("%(message)s"))
    logger.addHandler(handler)

START_TIME = time.time()
LOCK = threading.Lock()
MAX_TRACKED_PATHS = 100
METRIC_RETENTION_DAYS = 30
METRIC_CLEANUP_INTERVAL = 500
_persisted_metric_writes = 0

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


def _record_persisted_request(method, path, status_code, latency_ms):
    """Persist only route templates and request performance metadata; never payloads or query strings."""
    global _persisted_metric_writes
    db = SessionLocal()
    try:
        db.add(ApiRequestMetric(
            method=str(method)[:10],
            path=str(path)[:250],
            status_code=int(status_code),
            latency_ms=max(0.0, float(latency_ms)),
        ))
        db.commit()
        with LOCK:
            _persisted_metric_writes += 1
            should_cleanup = _persisted_metric_writes % METRIC_CLEANUP_INTERVAL == 0
        if should_cleanup:
            cutoff = datetime.now(timezone.utc) - timedelta(days=METRIC_RETENTION_DAYS)
            db.query(ApiRequestMetric).filter(
                ApiRequestMetric.created_at < cutoff
            ).delete(synchronize_session=False)
            db.commit()
        return True
    except Exception as exc:
        db.rollback()
        logger.warning(json.dumps({
            "event": "request_metrics_persistence_failed",
            "error_type": type(exc).__name__,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }))
        return False
    finally:
        db.close()


def _database_request_metrics():
    db = SessionLocal()
    try:
        cutoff = datetime.now(timezone.utc) - timedelta(days=METRIC_RETENTION_DAYS)
        recent = ApiRequestMetric.created_at >= cutoff
        total = db.query(func.count(ApiRequestMetric.id)).filter(recent).scalar() or 0
        errors = db.query(func.count(ApiRequestMetric.id)).filter(
            recent,
            ApiRequestMetric.status_code >= 500
        ).scalar() or 0
        average_latency = db.query(func.avg(ApiRequestMetric.latency_ms)).filter(
            recent
        ).scalar() or 0
        status_rows = db.query(
            ApiRequestMetric.status_code,
            func.count(ApiRequestMetric.id)
        ).filter(recent).group_by(ApiRequestMetric.status_code).all()
        path_rows = db.query(
            ApiRequestMetric.path,
            func.count(ApiRequestMetric.id).label("request_count")
        ).filter(recent).group_by(ApiRequestMetric.path).order_by(
            func.count(ApiRequestMetric.id).desc()
        ).limit(MAX_TRACKED_PATHS).all()
        return {
            "total": int(total),
            "errors": int(errors),
            "error_rate_percent": round(errors / total * 100, 2) if total else 0,
            "average_latency_ms": round(float(average_latency), 2),
            "status_codes": {str(code): int(count) for code, count in status_rows},
            "paths": {path: int(count) for path, count in path_rows},
        }
    finally:
        db.close()



def get_metrics_history(days=7):
    """Return actual database-backed daily request aggregates for the requested window."""
    days = max(1, min(int(days), METRIC_RETENTION_DAYS))
    cutoff = datetime.now(timezone.utc) - timedelta(days=days)
    db = SessionLocal()
    try:
        rows = db.query(
            func.date(ApiRequestMetric.created_at).label("day"),
            func.count(ApiRequestMetric.id).label("requests"),
            func.sum(
                case((ApiRequestMetric.status_code >= 500, 1), else_=0)
            ).label("errors"),
            func.avg(ApiRequestMetric.latency_ms).label("average_latency_ms"),
        ).filter(
            ApiRequestMetric.created_at >= cutoff
        ).group_by(
            func.date(ApiRequestMetric.created_at)
        ).order_by(
            func.date(ApiRequestMetric.created_at)
        ).all()
        return {
            "persistence": "database",
            "days": days,
            "retention_days": METRIC_RETENTION_DAYS,
            "data": [
                {
                    "date": str(row.day),
                    "requests": int(row.requests or 0),
                    "errors": int(row.errors or 0),
                    "average_latency_ms": round(float(row.average_latency_ms or 0), 2),
                }
                for row in rows
            ],
        }
    finally:
        db.close()


def get_metrics():
    persistence = "database"
    try:
        request_metrics = _database_request_metrics()
    except Exception as exc:
        persistence = "process_local_fallback"
        logger.warning(json.dumps({
            "event": "request_metrics_database_read_failed",
            "error_type": type(exc).__name__,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }))
        with LOCK:
            requests = METRICS["total_requests"]
            errors = METRICS["total_errors"]
            request_metrics = {
                "total": requests,
                "errors": errors,
                "error_rate_percent": round(errors / requests * 100, 2) if requests else 0,
                "average_latency_ms": round(METRICS["total_latency_ms"] / requests, 2) if requests else 0,
                "status_codes": dict(METRICS["status_codes"]),
                "paths": dict(METRICS["paths"]),
            }

    with LOCK:
        ai_calls = dict(METRICS["ai_calls"])
    return {
        "service": "Operational Genius",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "uptime_seconds": round(time.time() - START_TIME, 2),
        "persistence": persistence,
        "retention_days": METRIC_RETENTION_DAYS,
        "requests": request_metrics,
        "ai_calls": ai_calls,
        "ai_calls_scope": "process-local counters; reset on restart",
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
            route = request.scope.get("route")
            # Route templates avoid storing shipment IDs or other dynamic URL segments.
            path = getattr(route, "path", None) or "_unmatched"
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

            await run_in_threadpool(
                _record_persisted_request, request.method, path, status_code, latency
            )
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


@router.get("/metrics/history")
def observability_metrics_history(days: int = Query(default=7, ge=1, le=30)):
    try:
        return get_metrics_history(days)
    except Exception as exc:
        logger.warning(json.dumps({
            "event": "request_metrics_history_unavailable",
            "error_type": type(exc).__name__,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }))
        raise HTTPException(status_code=503, detail="Historical request metrics unavailable") from exc


@router.get("/providers")
def provider_metrics():
    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "scope": "in-memory process-local counters; reset on restart",
        "providers": get_provider_metrics()
    }


@router.get("/storage")
def observability_storage():
    """Report sanitized database connectivity and storage mode; never expose connection details."""
    backend = engine.dialect.name
    try:
        with engine.connect() as connection:
            connection.exec_driver_sql("SELECT 1").scalar_one()
        return {
            "status": "connected",
            "backend": backend,
            "storage_mode": "local_file_database" if backend == "sqlite" else "external_database",
            "durability_verified": False,
            "request_metrics_persistence": "database-backed with 30-day retention",
            "note": (
                "SQLite persistence depends on the host filesystem and its durability policy."
                if backend == "sqlite"
                else "Connection is live; provider retention, backups, and failover still require verification."
            ),
        }
    except Exception as exc:
        logger.error(json.dumps({
            "event": "database_connectivity_failure",
            "backend": backend,
            "error_type": type(exc).__name__,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }))
        raise HTTPException(status_code=503, detail="Database connection unavailable") from exc
