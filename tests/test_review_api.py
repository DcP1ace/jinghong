"""Test the real FastAPI routes without network access or a running container stack."""
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

from fastapi.testclient import TestClient
from host import state_db


class ReviewAPI(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        folder = tempfile.TemporaryDirectory()
        cls.addClassCleanup(folder.cleanup)
        # host.app also constructs its default ASGI instance at import time.
        with patch.object(state_db, "DATA_DIR", Path(folder.name)), patch.dict(
            sys.modules, {"websockets": Mock(name="unused_vnc_transport")}
        ):
            from host.app import create_workbench_app
            cls.app = create_workbench_app(Path(folder.name) / "fixture")

    def setUp(self):
        self.client = self.enterContext(TestClient(self.app))
        auth = self.app.state.auth
        if not auth.has_account():
            auth.set_account("test", "example-only-passphrase")
        sid = auth.create_session(ua="test", ip="127.0.0.1")
        self.client.cookies.set("jh_sid", sid)

    def test_review_route_requires_login_and_current_reply(self):
        rid = "run_draft"
        token = "d" * 32
        url = f"/api/agent/runs/{rid}/confirm"
        self.app.state.store.save_agent_run(
            rid, title="Draft", provider_id="offline", status="awaiting_review", messages=[],
            events=[{"kind": "status_change", "status": "awaiting_review", "review_id": token}],
            usage={"calls": 5},
        )
        payload = {"review_id": token}
        self.assertEqual(self.client.post(url, json={}).status_code, 422)
        self.assertEqual(self.client.post(url, json={"review_id": "e" * 32}).status_code, 409)
        self.assertEqual(self.client.post(url, json=payload).json()["status"], "completed")
        self.assertEqual(self.client.post(url, json=payload).status_code, 409)
        saved = self.client.get(f"/api/agent/runs/{rid}").json()
        self.assertEqual(saved["usage"]["calls"], 5)
        self.assertEqual(saved["events"][-1]["status"], "completed")
        self.client.cookies.clear()
        self.assertEqual(self.client.post(url, json=payload).status_code, 401)

    def test_step_limit_api_rejects_invalid_values(self):
        for cap in (-1, 101, "10", True):
            res = self.client.post("/api/agent/start", json={"prompt": "invalid", "max_steps": cap})
            self.assertEqual(res.status_code, 422)

    def test_ui_controls_are_served(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertIn('id="btnConfirmReview"', response.text)
        self.assertIn('id="maxSteps"', response.text)


if __name__ == "__main__":
    unittest.main()
