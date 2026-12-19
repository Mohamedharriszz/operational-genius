import unittest
from unittest.mock import patch, MagicMock

from fastapi import HTTPException

from app import execution_routes


class ExecutionSafetyTests(unittest.TestCase):
    def setUp(self):
        self.auth_patch = patch.object(execution_routes, "verify_reviewer", return_value="reviewer-01")
        self.auth_patch.start()
        self.db_patch = patch.object(execution_routes, "SessionLocal")
        self.session_factory = self.db_patch.start()
        self.db = self.session_factory.return_value

    def tearDown(self):
        self.db_patch.stop()
        self.auth_patch.stop()

    def test_only_approved_requests_can_be_executed(self):
        approval = MagicMock(status="pending", requested_action="notify carrier")
        self.db.query.return_value.filter.return_value.with_for_update.return_value.first.return_value = approval
        with patch.object(execution_routes, "execute_demo_action") as execute:
            with self.assertRaises(HTTPException) as caught:
                execution_routes.execute_approved_action(7, execution_routes.ExecuteRequest(action_type="notify_carrier"), reviewer_token="valid-test-token")
        self.assertEqual(caught.exception.status_code, 403)
        execute.assert_not_called()
        self.db.rollback.assert_called_once()
        self.db.close.assert_called_once()

    def test_action_must_match_approved_request(self):
        approval = MagicMock(status="approved", requested_action="notify carrier")
        self.db.query.return_value.filter.return_value.with_for_update.return_value.first.return_value = approval
        with patch.object(execution_routes, "execute_demo_action") as execute:
            with self.assertRaises(HTTPException) as caught:
                execution_routes.execute_approved_action(8, execution_routes.ExecuteRequest(action_type="escalate_operations"), reviewer_token="valid-test-token")
        self.assertEqual(caught.exception.status_code, 403)
        execute.assert_not_called()
        self.db.rollback.assert_called_once()
        self.db.close.assert_called_once()

    def test_action_matching_requires_relevant_approved_intent(self):
        self.assertTrue(execution_routes.action_matches_approval("notify_carrier", "Contact the assigned carrier about the delay"))
        self.assertFalse(execution_routes.action_matches_approval("notify_carrier", "Escalate this issue to operations"))
        self.assertFalse(execution_routes.action_matches_approval("escalate_operations", "Send a customer email"))

    def test_successful_execution_is_idempotent(self):
        approval = MagicMock(status="approved", shipment_id="OG-1001", requested_action="Contact the assigned carrier.")
        shipment = MagicMock(external_id="OG-1001")
        record = MagicMock(id=91, status="succeeded", attempt_count=1)
        approval_query = MagicMock(); approval_query.filter.return_value.with_for_update.return_value.first.return_value = approval
        shipment_query = MagicMock(); shipment_query.filter.return_value.first.return_value = shipment
        record_query = MagicMock(); record_query.filter.return_value.with_for_update.return_value.first.return_value = record
        self.db.query.side_effect = [approval_query, shipment_query, record_query]
        with patch.object(execution_routes, "execute_demo_action") as execute:
            result = execution_routes.execute_approved_action(9, execution_routes.ExecuteRequest(action_type="notify_carrier"), reviewer_token="valid-test-token")
        self.assertTrue(result["already_executed"])
        self.assertFalse(result["execution_performed"])
        self.assertEqual(result["execution_id"], 91)
        execute.assert_not_called()
        self.db.close.assert_called_once()

    def test_running_execution_cannot_be_started_twice(self):
        approval = MagicMock(status="approved", shipment_id="OG-1001", requested_action="Contact the assigned carrier.")
        shipment = MagicMock(external_id="OG-1001")
        record = MagicMock(id=92, status="running", attempt_count=1)
        approval_query = MagicMock(); approval_query.filter.return_value.with_for_update.return_value.first.return_value = approval
        shipment_query = MagicMock(); shipment_query.filter.return_value.first.return_value = shipment
        record_query = MagicMock(); record_query.filter.return_value.with_for_update.return_value.first.return_value = record
        self.db.query.side_effect = [approval_query, shipment_query, record_query]
        with patch.object(execution_routes, "execute_demo_action") as execute:
            with self.assertRaises(HTTPException) as caught:
                execution_routes.execute_approved_action(10, execution_routes.ExecuteRequest(action_type="notify_carrier"), reviewer_token="valid-test-token")
        self.assertEqual(caught.exception.status_code, 409)
        execute.assert_not_called()
        self.db.rollback.assert_called_once()
        self.db.close.assert_called_once()


if __name__ == "__main__":
    unittest.main()