import json
import unittest
from unittest.mock import MagicMock, patch

from fastapi import HTTPException

from app import incident_routes


class IncidentAuditSafetyTests(unittest.TestCase):
    def setUp(self):
        self.auth_patch = patch.object(incident_routes, "verify_incident_reviewer", return_value="reviewer-test-01")
        self.auth_patch.start()
        self.db = MagicMock()
        self.incident = MagicMock(incident_key="INC-TEST123", status="new", title="Shipment delay", description="", severity="high", shipment_id="OG-1001", source="manual", created_by="reviewer-test-01", created_at=None, updated_at=None)
        self.db.query.return_value.filter.return_value.with_for_update.return_value.first.return_value = self.incident

    def tearDown(self):
        self.auth_patch.stop()

    def test_status_change_records_reviewer_and_transition_audit(self):
        result = incident_routes.update_incident_status(
            "INC-TEST123",
            incident_routes.IncidentStatusUpdate(status="investigating", comment="Assigned for investigation."),
            reviewer_token="test-token",
            db=self.db,
        )
        self.assertEqual(result["incident"]["status"], "investigating")
        self.assertEqual(result["reviewer"], "reviewer-test-01")
        self.assertFalse(result["execution_performed"])
        self.db.commit.assert_called_once()
        event = self.db.add.call_args.args[0]
        self.assertEqual(event.event_type, "incident_status_changed")
        self.assertEqual(event.actor_id, "reviewer-test-01")
        self.assertEqual(event.entity_id, "INC-TEST123")
        self.assertEqual(json.loads(event.details), {
            "previous_status": "new",
            "new_status": "investigating",
            "comment": "Assigned for investigation.",
        })

    def test_whitespace_only_comment_is_rejected(self):
        with self.assertRaises(HTTPException) as caught:
            incident_routes.update_incident_status(
                "INC-TEST123",
                incident_routes.IncidentStatusUpdate(status="investigating", comment="   "),
                reviewer_token="test-token",
                db=self.db,
            )
        self.assertEqual(caught.exception.status_code, 422)
        self.db.commit.assert_not_called()
        self.db.add.assert_not_called()

    def test_duplicate_status_transition_is_rejected(self):
        self.incident.status = "investigating"
        with self.assertRaises(HTTPException) as caught:
            incident_routes.update_incident_status(
                "INC-TEST123",
                incident_routes.IncidentStatusUpdate(status="investigating", comment="Still investigating."),
                reviewer_token="test-token",
                db=self.db,
            )
        self.assertEqual(caught.exception.status_code, 409)
        self.db.commit.assert_not_called()
        self.db.add.assert_not_called()


if __name__ == "__main__":
    unittest.main()
