import os
import unittest
from unittest.mock import patch

from fastapi import HTTPException

from app.multi_agent_routes import MultiAgentRequest, multi_agent_investigate


class MultiAgentReviewerAuthorizationTests(unittest.TestCase):
    def setUp(self):
        self.environment = patch.dict(
            os.environ, {"DEMO_REVIEWER_TOKEN": "unit-test-reviewer-token"}
        )
        self.environment.start()

    def tearDown(self):
        self.environment.stop()

    def test_investigation_rejects_missing_reviewer_token(self):
        request = MultiAgentRequest(shipment_id="DEMO-SHIPMENT-01")
        with self.assertRaises(HTTPException) as raised:
            multi_agent_investigate(request, reviewer_token=None)
        self.assertEqual(raised.exception.status_code, 401)

    def test_investigation_rejects_invalid_reviewer_token(self):
        request = MultiAgentRequest(shipment_id="DEMO-SHIPMENT-01")
        with self.assertRaises(HTTPException) as raised:
            multi_agent_investigate(request, reviewer_token="wrong-token")
        self.assertEqual(raised.exception.status_code, 401)

    @patch("app.multi_agent_routes.SessionLocal")
    @patch("app.multi_agent_routes.run_multi_agent_investigation")
    def test_valid_reviewer_can_run_recommendation_workflow(self, run_workflow, session):
        shipment = type("Shipment", (), {
            "external_id": "DEMO-SHIPMENT-01",
            "status": "delayed",
            "origin": "Chennai",
            "destination": "Bengaluru",
            "carrier": "Demo Carrier",
            "promised_delivery": None,
        })()
        db = session.return_value
        db.query.return_value.filter.return_value.first.return_value = shipment
        run_workflow.return_value = {
            "shipment_id": shipment.external_id,
            "approval_required": True,
            "execution_performed": False,
        }
        result = multi_agent_investigate(
            MultiAgentRequest(shipment_id=shipment.external_id),
            reviewer_token="unit-test-reviewer-token",
        )
        self.assertTrue(result["approval_required"])
        self.assertFalse(result["execution_performed"])
        db.close.assert_called_once()


if __name__ == "__main__":
    unittest.main()
