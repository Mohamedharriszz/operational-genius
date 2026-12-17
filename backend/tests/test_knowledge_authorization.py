import os
import unittest
from unittest.mock import patch

from fastapi import HTTPException

from app.knowledge_routes import (
    KnowledgeQuery,
    get_knowledge_status,
    investigate_with_knowledge,
    query_knowledge,
    upload_knowledge_document,
)


class KnowledgeReviewerAuthorizationTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.environment = patch.dict(os.environ, {"DEMO_REVIEWER_TOKEN": "unit-test-reviewer-token"})
        self.environment.start()

    def tearDown(self):
        self.environment.stop()

    async def test_document_ingest_rejects_missing_reviewer_token(self):
        with self.assertRaises(HTTPException) as raised:
            await upload_knowledge_document(file=None, reviewer_token=None)
        self.assertEqual(raised.exception.status_code, 401)

    async def test_knowledge_status_rejects_missing_reviewer_token(self):\n        with self.assertRaises(HTTPException) as raised:\n            get_knowledge_status(reviewer_token=None)\n        self.assertEqual(raised.exception.status_code, 401)\n\n    async def test_private_search_rejects_missing_reviewer_token(self):
        with self.assertRaises(HTTPException) as raised:
            query_knowledge(KnowledgeQuery(query="shipment policy"), reviewer_token=None)
        self.assertEqual(raised.exception.status_code, 401)

    async def test_shipment_knowledge_investigation_rejects_missing_reviewer_token(self):
        with self.assertRaises(HTTPException) as raised:
            investigate_with_knowledge("DEMO-SHIPMENT-01", reviewer_token=None)
        self.assertEqual(raised.exception.status_code, 401)

    async def test_private_search_accepts_valid_reviewer_token(self):
        with patch("app.knowledge_routes.search_knowledge", return_value=[]):
            result = query_knowledge(
                KnowledgeQuery(query="shipment policy"),
                reviewer_token="unit-test-reviewer-token",
            )
        self.assertEqual(result["result_count"], 0)
        self.assertEqual(result["answer_mode"], "retrieval_only")


if __name__ == "__main__":
    unittest.main()
