"""Regression tests for TITAN API boundaries; no live model or database required."""
import importlib
import os
import unittest
from unittest.mock import patch, AsyncMock

from fastapi.testclient import TestClient


class ApiSecurityContractTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.env = patch.dict(os.environ, {"TITAN_TOKEN": "test-token-only-0123456789abcdef", "DATABASE_URL": ""})
        cls.env.start()
        cls.module = importlib.import_module("services.engine.app")
        cls.client = TestClient(cls.module.app)
        cls.headers = {"Authorization": "Bearer test-token-only-0123456789abcdef"}

    @classmethod
    def tearDownClass(cls):
        cls.client.close()
        cls.env.stop()

    def test_missing_token_is_rejected(self):
        response = self.client.get("/api/models")
        self.assertEqual(response.status_code, 401)

    def test_invalid_token_is_rejected(self):
        response = self.client.get("/api/models", headers={"Authorization": "Bearer invalid"})
        self.assertEqual(response.status_code, 401)

    def test_unknown_file_is_rejected_before_model_call(self):
        with patch.object(self.module, "ollama", new_callable=AsyncMock) as model:
            response = self.client.post("/api/generate", headers=self.headers, json={
                "name": "test", "task": "Make a website",
                "files": {"../../secrets.txt": "hello"},
            })
            self.assertEqual(response.status_code, 422)
            model.assert_not_awaited()

    def test_embedded_api_key_is_rejected_before_model_call(self):
        with patch.object(self.module, "ollama", new_callable=AsyncMock) as model:
            response = self.client.post("/api/generate", headers=self.headers, json={
                "name": "test", "task": "Use sk-" + "x" * 25 + " for generation",
            })
            self.assertEqual(response.status_code, 422)
            model.assert_not_awaited()

    def test_capability_contract_never_claims_unsupported_features(self):
        response = self.client.get("/api/capabilities", headers=self.headers)
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["projectTypes"], ["static-html-css"])
        self.assertFalse(body["features"]["arbitraryCodeExecution"])
        self.assertFalse(body["features"]["multiAgentExecution"])
        self.assertFalse(body["generation"]["verifiedOnline"])
        self.assertNotIn("test-token-only", str(body))

    def test_capability_contract_requires_authorization(self):
        self.assertEqual(self.client.get("/api/capabilities").status_code, 401)

    def test_available_model_list(self):
        with patch.object(self.module, "ollama", new_callable=AsyncMock) as model:
            model.return_value = {"models": [{"name": self.module.MODEL}]}
            response = self.client.get("/api/models", headers=self.headers)
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json()["models"], [self.module.MODEL])

    def test_invalid_model_output_does_not_succeed(self):
        with patch.object(self.module, "ollama", new_callable=AsyncMock) as model:
            model.return_value = {"message": {"content": '{"plan":[],"files":{}}'}}
            response = self.client.post("/api/generate", headers=self.headers, json={
                "name": "test", "task": "Make a website",
            })
            self.assertEqual(response.status_code, 502)


if __name__ == "__main__":
    unittest.main()
