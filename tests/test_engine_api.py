import json
import unittest
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

from services.engine import app as engine


class EngineAPI(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(engine.app)
        self.config = patch.multiple(engine, APP_TOKEN="test-token-with-at-least-24-characters", DATABASE_URL="")
        self.config.start()
        self.addCleanup(self.config.stop)
        self.auth = {"Authorization": "Bearer " + engine.APP_TOKEN}

    def test_models_requires_token_and_returns_installed_model(self):
        with patch.object(engine, "ollama", AsyncMock(return_value={"models": [{"name": engine.MODEL}]})) as upstream:
            self.assertEqual(self.client.get("/api/models").status_code, 401)
            response = self.client.get("/api/models", headers=self.auth)
        self.assertEqual(response.json(), {"models": [engine.MODEL]})
        upstream.assert_awaited_once_with("/api/tags")

    def test_generation_parses_real_provider_protocol_shape(self):
        output = {"plan": ["Create HTML", "Write styles"], "files": {"index.html": "<main>Hello</main>", "styles.css": "main { color: red; }"}}
        provider_reply = {"message": {"content": json.dumps(output)}, "prompt_eval_count": 180, "eval_count": 42}
        with patch.object(engine, "ollama", AsyncMock(return_value=provider_reply)) as upstream:
            response = self.client.post("/api/generate", headers=self.auth, json={"name": "Atlas", "task": "Make a landing page"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["files"], output["files"])
        self.assertEqual(response.json()["outputTokens"], 42)
        path, payload = upstream.await_args.args
        self.assertEqual(path, "/api/chat")
        self.assertFalse(payload["stream"])
        self.assertEqual(payload["options"]["num_predict"], 2400)
        self.assertIn("Make a landing page", payload["messages"][1]["content"])

    def test_denies_paths_outside_workspace_and_key_like_input(self):
        with patch.object(engine, "ollama", AsyncMock()) as upstream:
            outside = self.client.post("/api/generate", headers=self.auth, json={"name": "Test", "task": "Read a file", "files": {"../config": "text"}})
            key = self.client.post("/api/generate", headers=self.auth, json={"name": "Test", "task": "-----BEGIN PRIVATE KEY-----"})
        self.assertEqual(outside.status_code, 422)
        self.assertEqual(key.status_code, 422)
        upstream.assert_not_awaited()

    def test_rejects_malformed_generation_and_oversized_body(self):
        with patch.object(engine, "ollama", AsyncMock(return_value={"message": {"content": "{}"}})):
            response = self.client.post("/api/generate", headers=self.auth, json={"name": "Test", "task": "Build"})
        self.assertEqual(response.status_code, 502)
        too_large = self.client.post("/api/generate", headers=self.auth, content=b"x" * (engine.MAX_BODY + 1))
        self.assertEqual(too_large.status_code, 413)


if __name__ == "__main__":
    unittest.main()
