import os
import unittest
from unittest.mock import patch

from fastapi import HTTPException

from app.agent_routes import InvestigationRequest, investigate_shipment
from app.approval_routes import ApprovalCreate, create_approval_request
from app.incident_routes import IncidentCreate, create_incident, get_incidents
from app.shipment_routes import ingest_csv


class BackendWriteRouteAuthorizationTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.environment = patch.dict(os.environ, {"DEMO_REVIEWER_TOKEN": "unit-test-reviewer-token"})
        self.environment.start()

    def tearDown(self):
        self.environment.stop()

    def assert_unauthorized(self, call):
        with self.assertRaises(HTTPException) as raised:
            call()
        self.assertEqual(raised.exception.status_code, 401)

    def test_incident_list_requires_reviewer(self):
        self.assert_unauthorized(lambda: get_incidents(reviewer_token=None, db=None))

    def test_incident_creation_requires_reviewer_before_database_access(self):
        payload = IncidentCreate(title="Test incident")
        self.assert_unauthorized(lambda: create_incident(payload, reviewer_token=None, db=None))

    def test_approval_creation_requires_reviewer_before_database_access(self):
        payload = ApprovalCreate(shipment_id="OG-1001", requested_action="Notify carrier about delay")
        self.assert_unauthorized(lambda: create_approval_request(payload, reviewer_token=None))

    async def test_csv_ingestion_requires_reviewer_before_file_access(self):
        with self.assertRaises(HTTPException) as raised:
            await ingest_csv(file=None, reviewer_token=None, db=None)
        self.assertEqual(raised.exception.status_code, 401)

    def test_single_agent_investigation_requires_reviewer_before_database_access(self):
        request = InvestigationRequest(shipment_id="OG-1001")
        self.assert_unauthorized(lambda: investigate_shipment(request, reviewer_token=None))


if __name__ == "__main__":
    unittest.main()
