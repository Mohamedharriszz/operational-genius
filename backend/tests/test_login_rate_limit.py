import os
import unittest
from unittest.mock import patch
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from app.database import Base
from app.models import LoginAttempt
from app.auth_rate_limit_routes import LoginRateLimitKey, reserve_login_attempt, clear_login_failures

TOKEN = "unit-test-reviewer-token"
KEY_A = "a" * 64
KEY_B = "b" * 64

class LoginRateLimitTests(unittest.TestCase):
    def setUp(self):
        self.env = patch.dict(os.environ, {"DEMO_REVIEWER_TOKEN": TOKEN})
        self.env.start()
        self.engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
        Base.metadata.create_all(self.engine)
        self.session = sessionmaker(bind=self.engine)()

    def tearDown(self):
        self.session.close()
        self.engine.dispose()
        self.env.stop()

    def test_five_attempts_allowed_then_sixth_blocked_for_fifteen_minutes(self):
        payload = LoginRateLimitKey(client_key=KEY_A)
        for _ in range(5):
            self.assertFalse(reserve_login_attempt(payload, reviewer_token=TOKEN, db=self.session)["limited"])
        blocked = reserve_login_attempt(payload, reviewer_token=TOKEN, db=self.session)
        self.assertTrue(blocked["limited"])
        self.assertGreater(blocked["retry_after_seconds"], 0)

    def test_client_keys_are_isolated(self):
        reserve_login_attempt(LoginRateLimitKey(client_key=KEY_A), reviewer_token=TOKEN, db=self.session)
        self.assertFalse(reserve_login_attempt(LoginRateLimitKey(client_key=KEY_B), reviewer_token=TOKEN, db=self.session)["limited"])

    def test_successful_login_clears_attempts(self):
        payload = LoginRateLimitKey(client_key=KEY_A)
        for _ in range(4):
            reserve_login_attempt(payload, reviewer_token=TOKEN, db=self.session)
        clear_login_failures(payload, reviewer_token=TOKEN, db=self.session)
        self.assertIsNone(self.session.query(LoginAttempt).filter_by(client_key=KEY_A).first())
        for _ in range(5):
            self.assertFalse(reserve_login_attempt(payload, reviewer_token=TOKEN, db=self.session)["limited"])

    def test_invalid_token_rejected_before_database_access(self):
        with self.assertRaises(HTTPException) as raised:
            reserve_login_attempt(LoginRateLimitKey(client_key=KEY_A), reviewer_token="wrong", db=None)
        self.assertEqual(raised.exception.status_code, 401)

    def test_malformed_client_key_is_rejected(self):
        with self.assertRaises(ValueError):
            LoginRateLimitKey(client_key="not-a-hash")

    def test_expired_failure_window_resets(self):
        payload = LoginRateLimitKey(client_key=KEY_A)
        with patch("app.auth_rate_limit_routes.time.time", return_value=100000):
            for _ in range(4):
                reserve_login_attempt(payload, reviewer_token=TOKEN, db=self.session)
        with patch("app.auth_rate_limit_routes.time.time", return_value=100901):
            result = reserve_login_attempt(payload, reviewer_token=TOKEN, db=self.session)
        self.assertFalse(result["limited"])
        self.assertEqual(self.session.query(LoginAttempt).filter_by(client_key=KEY_A).first().failure_count, 1)

if __name__ == "__main__":
    unittest.main()
