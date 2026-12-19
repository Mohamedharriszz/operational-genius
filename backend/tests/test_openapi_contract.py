import unittest

from app.main import app


class OpenAPIContractTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.schema = app.openapi()
        cls.paths = cls.schema["paths"]

    @classmethod
    def tearDownClass(cls):
        # Close the SQLite connection created during app import in CI.
        from app.database import engine
        engine.dispose()

    def operation(self, path, method):
        return self.paths[path][method.lower()]

    def test_reviewer_security_scheme_is_declared(self):
        scheme = self.schema["components"]["securitySchemes"]["ReviewerToken"]
        self.assertEqual(scheme["type"], "apiKey")
        self.assertEqual(scheme["in"], "header")
        self.assertEqual(scheme["name"], "X-Demo-Reviewer-Token")

    def test_all_reviewer_operations_are_protected(self):
        expected = {
            ("/api/v1/shipments/{shipment_id}/detail", "get"),
            ("/api/v1/shipments/ingest", "post"),
            ("/api/v1/incidents", "get"),
            ("/api/v1/incidents", "post"),
            ("/api/v1/incidents/{incident_key}/status", "patch"),
            ("/api/v1/incidents/{incident_key}/history", "get"),
            ("/api/v1/approvals/requests", "get"),
            ("/api/v1/approvals/requests", "post"),
            ("/api/v1/approvals/requests/{approval_id}/decision", "post"),
            ("/api/v1/approvals/audit", "get"),
            ("/api/v1/execution/approvals/{approval_id}/execute", "post"),
            ("/api/v1/execution/status", "get"),
            ("/api/v1/knowledge/status", "get"),
            ("/api/v1/knowledge/ingest", "post"),
            ("/api/v1/knowledge/search", "post"),
            ("/api/v1/knowledge/investigate/{shipment_id}", "post"),
            ("/api/v1/multi-agent/investigate", "post"),
            ("/api/v1/agents/investigate", "post"),
            ("/api/v1/integrations/webhooks/events", "get"),
            ("/api/v1/auth/rate-limit/check", "post"),
            ("/api/v1/auth/rate-limit/failure", "post"),
            ("/api/v1/auth/rate-limit/clear", "post"),
        }
        actual = set()
        for path, path_item in self.paths.items():
            for method, operation in path_item.items():
                if method in {"get", "post", "put", "patch", "delete"}:
                    if operation.get("security") == [{"ReviewerToken": []}]:
                        actual.add((path, method))
        self.assertEqual(actual, expected)

    def test_public_operations_remain_public(self):
        public_operations = [
            ("/health", "get"),
            ("/api/v1/shipments", "get"),
            ("/api/v1/integrations", "get"),
        ]
        for path, method in public_operations:
            operation = self.operation(path, method)
            self.assertNotIn("security", operation, f"{method.upper()} {path}")

    def test_protected_operations_document_auth_failures(self):
        for path, path_item in self.paths.items():
            for method, operation in path_item.items():
                if method in {"get", "post", "put", "patch", "delete"} and operation.get("security") == [{"ReviewerToken": []}]:
                    self.assertIn("401", operation["responses"], f"{method.upper()} {path}")
                    self.assertIn("503", operation["responses"], f"{method.upper()} {path}")
                    self.assertFalse(
                        any(
                            parameter.get("in") == "header"
                            and parameter.get("name", "").lower() == "x-demo-reviewer-token"
                            for parameter in operation.get("parameters", [])
                        ),
                        f"Auth header should be represented by security, not an optional parameter: {method.upper()} {path}",
                    )

    def test_webhook_declares_arbitrary_json_body(self):
        operation = self.operation("/api/v1/integrations/webhooks/{provider}", "post")
        body = operation["requestBody"]
        self.assertTrue(body["required"])
        self.assertIn("application/json", body["content"])

    def test_servers_are_explicit(self):
        urls = {server["url"] for server in self.schema["servers"]}
        self.assertIn("https://operational-genius.onrender.com", urls)
        self.assertIn("http://localhost:8000", urls)

    def test_all_local_schema_references_resolve(self):
        def walk(value):
            if isinstance(value, dict):
                ref = value.get("$ref")
                if ref:
                    self.assertTrue(ref.startswith("#/"), f"Unexpected external ref: {ref}")
                    target = self.schema
                    for part in ref[2:].split("/"):
                        part = part.replace("~1", "/").replace("~0", "~")
                        target = target[part]
                    self.assertIsNotNone(target)
                for child in value.values():
                    walk(child)
            elif isinstance(value, list):
                for child in value:
                    walk(child)

        walk(self.schema)


if __name__ == "__main__":
    unittest.main()
