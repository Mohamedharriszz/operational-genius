import json
import unittest
from unittest.mock import MagicMock, patch

from fastapi import HTTPException

from app import approval_routes


class ApprovalDecisionSafetyTests(unittest.TestCase):
    def setUp(self):
        self.auth_patch = patch.object(
            approval_routes, "verify_reviewer", return_value="reviewer-test-01"
        )
        self.verify_reviewer = self.auth_patch.start()
        self.db_patch = patch.object(approval_routes, "SessionLocal")
        self.session_factory = self.db_patch.start()
        self.db = self.session_factory.return_value
        self.approval = MagicMock(
            id=42,
            status="pending",
            shipment_id="OG-1001",
            requested_action="Contact the assigned carrier.",
        )
        (
            self.db.query.return_value
            .filter.return_value
            .with_for_update.return_value
            .first.return_value
        ) = self.approval

    def tearDown(self):
        self.db_patch.stop()
        self.auth_patch.stop()

    def test_approval_decision_is_recorded_without_execution(self):
        result = approval_routes.decide_approval(
            42,
            approval_routes.ApprovalDecision(
                decision="approved", comment="Reviewed evidence and approved."
            ),
            reviewer_token="test-token",
        )

        self.assertEqual(result["status"], "approved")
        self.assertEqual(result["reviewer_id"], "reviewer-test-01")
        self.assertFalse(result["execution_performed"])
        self.assertEqual(self.approval.reviewer_id, "reviewer-test-01")
        self.assertEqual(
            self.approval.reviewer_comment, "Reviewed evidence and approved."
        )
        self.assertIsNotNone(self.approval.reviewed_at)
        self.db.commit.assert_called_once()
        self.db.close.assert_called_once()

        audit_event = self.db.add.call_args.args[0]
        self.assertEqual(audit_event.event_type, "approval_decision")
        self.assertEqual(audit_event.entity_id, "42")
        self.assertEqual(audit_event.actor_id, "reviewer-test-01")
        self.assertEqual(
            json.loads(audit_event.details),
            {"decision": "approved", "comment": "Reviewed evidence and approved."},
        )

    def test_rejection_is_recorded_as_a_decision_only(self):
        result = approval_routes.decide_approval(
            42,
            approval_routes.ApprovalDecision(
                decision="rejected", comment="Insufficient evidence."
            ),
            reviewer_token="test-token",
        )

        self.assertEqual(result["status"], "rejected")
        self.assertFalse(result["execution_performed"])
        self.assertEqual(self.approval.status, "rejected")
        self.db.commit.assert_called_once()

    def test_duplicate_decision_is_rejected_without_mutation(self):
        self.approval.status = "approved"
        with self.assertRaises(HTTPException) as caught:
            approval_routes.decide_approval(
                42,
                approval_routes.ApprovalDecision(
                    decision="rejected", comment="Changed my mind."
                ),
                reviewer_token="test-token",
            )
        self.assertEqual(caught.exception.status_code, 409)
        self.db.commit.assert_not_called()
        self.db.rollback.assert_called_once()
        self.db.add.assert_not_called()
        self.db.close.assert_called_once()

    def test_missing_approval_returns_not_found(self):
        (
            self.db.query.return_value
            .filter.return_value
            .with_for_update.return_value
            .first.return_value
        ) = None
        with self.assertRaises(HTTPException) as caught:
            approval_routes.decide_approval(
                999,
                approval_routes.ApprovalDecision(
                    decision="approved", comment="Reviewed."
                ),
                reviewer_token="test-token",
            )
        self.assertEqual(caught.exception.status_code, 404)
        self.db.commit.assert_not_called()
        self.db.rollback.assert_called_once()


if __name__ == "__main__":
    unittest.main()