import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base
from app.models import ApiRequestMetric
from app import observability


class DurableRequestMetricsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.test_engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(bind=cls.test_engine)
        cls.test_session = sessionmaker(bind=cls.test_engine)

    @classmethod
    def tearDownClass(cls):
        cls.test_engine.dispose()

    def setUp(self):
        self.session_patch = patch.object(observability, "SessionLocal", self.test_session)
        self.session_patch.start()
        with self.test_session() as db:
            db.query(ApiRequestMetric).delete()
            db.commit()

    def tearDown(self):
        self.session_patch.stop()

    def test_request_metrics_are_persisted_without_url_payloads(self):
        saved = observability._record_persisted_request(
            "GET", "/api/v1/shipments/{shipment_id}/detail", 200, 42.5
        )
        self.assertTrue(saved)
        with self.test_session() as db:
            row = db.query(ApiRequestMetric).one()
            self.assertEqual(row.path, "/api/v1/shipments/{shipment_id}/detail")
            self.assertEqual(row.status_code, 200)
            self.assertEqual(row.method, "GET")
            self.assertAlmostEqual(row.latency_ms, 42.5)

    def test_metrics_aggregate_durable_requests_after_process_counter_reset(self):
        observability._record_persisted_request("GET", "/health", 200, 10)
        observability._record_persisted_request("POST", "/api/test", 503, 30)
        result = observability.get_metrics()
        self.assertEqual(result["persistence"], "database")
        self.assertEqual(result["requests"]["total"], 2)
        self.assertEqual(result["requests"]["errors"], 1)
        self.assertEqual(result["requests"]["status_codes"], {"200": 1, "503": 1})
        self.assertEqual(result["requests"]["paths"], {"/health": 1, "/api/test": 1})
        self.assertEqual(result["retention_days"], 30)

    def test_metrics_fall_back_to_process_counters_when_database_read_fails(self):
        with patch.object(observability, "SessionLocal", side_effect=RuntimeError("database unavailable")):
            result = observability.get_metrics()
        self.assertEqual(result["persistence"], "process_local_fallback")
        self.assertEqual(result["ai_calls_scope"], "process-local counters; reset on restart")
        self.assertIn("requests", result)

    def test_metrics_history_returns_real_daily_database_aggregates(self):
        observability._record_persisted_request("GET", "/health", 200, 10)
        observability._record_persisted_request("POST", "/api/test", 503, 30)
        result = observability.get_metrics_history(days=7)
        self.assertEqual(result["persistence"], "database")
        self.assertEqual(result["days"], 7)
        self.assertEqual(len(result["data"]), 1)
        self.assertEqual(result["data"][0]["requests"], 2)
        self.assertEqual(result["data"][0]["errors"], 1)
        self.assertEqual(result["data"][0]["average_latency_ms"], 20.0)


    def test_metrics_summary_excludes_records_outside_retention_window(self):
        now = datetime.now(timezone.utc)
        expired = now - timedelta(days=observability.METRIC_RETENTION_DAYS + 1)
        with self.test_session() as db:
            db.add(ApiRequestMetric(
                method="GET", path="/expired", status_code=500,
                latency_ms=100, created_at=expired,
            ))
            db.add(ApiRequestMetric(
                method="GET", path="/health", status_code=200,
                latency_ms=20, created_at=now,
            ))
            db.commit()

        result = observability.get_metrics()
        self.assertEqual(result["requests"]["total"], 1)
        self.assertEqual(result["requests"]["errors"], 0)
        self.assertEqual(result["requests"]["status_codes"], {"200": 1})
        self.assertEqual(result["requests"]["paths"], {"/health": 1})

    def test_invalid_latency_is_safely_clamped(self):
        self.assertTrue(observability._record_persisted_request("GET", "/health", 200, -10))
        with self.test_session() as db:
            row = db.query(ApiRequestMetric).one()
            self.assertEqual(row.latency_ms, 0)


if __name__ == "__main__":
    unittest.main()
