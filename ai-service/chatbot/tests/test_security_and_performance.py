"""Phase 7 Security, Prompt-Injection, Auth, Concurrency, and Performance Tests."""
import json
import os
import sys
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import MagicMock, patch

CHATBOT_DIR = Path(__file__).resolve().parent.parent
if str(CHATBOT_DIR) not in sys.path:
    sys.path.insert(0, str(CHATBOT_DIR))

import agent  # noqa: E402
import auth  # noqa: E402
import chat_store  # noqa: E402
import db  # noqa: E402
import mcp_server  # noqa: E402
from test_chatbot_db import FakeClient  # noqa: E402


class SecurityAndPerformanceTests(unittest.TestCase):
    def setUp(self):
        self.fake_client = FakeClient()
        db._client = self.fake_client
        self.env_patch = patch.dict(
            os.environ,
            {
                "MONGODB_URI": "mongodb://localhost:27017/SmartStayX",
                "MONGODB_DB_NAME": "SmartStayX",
                "CHATBOT_DB_NAME": "SmartStayX_Chatbot",
                "ALLOW_UNVERIFIED_USER_ID": "false",
            },
        )
        self.env_patch.start()
        db.init_db()

    def tearDown(self):
        self.env_patch.stop()
        db._client = None

    def test_spoofed_x_user_id_header_ignored_and_invalid_bearer_rejected(self):
        fake_req = MagicMock()
        fake_req.headers = {"X-User-Id": "victim_user", "Authorization": ""}
        fake_req.args = {}
        uid, tok = auth.resolve_request_identity(fake_req, body={"user_id": "victim_user"})
        self.assertIsNone(uid)
        self.assertIsNone(tok)

        # Invalid Bearer token fails closed
        fake_req_bad = MagicMock()
        fake_req_bad.headers = {"Authorization": "Bearer invalid.jwt.token"}
        bad_resp = MagicMock(status_code=401, content=b'{"message":"Unauthorized"}')
        with patch("auth.requests.get", return_value=bad_resp):
            with self.assertRaises(auth.AuthenticationError):
                auth.resolve_request_identity(fake_req_bad)

        # Valid Bearer token resolves verified identity
        fake_req_ok = MagicMock()
        fake_req_ok.headers = {"Authorization": "Bearer valid.jwt.token"}
        ok_resp = MagicMock(status_code=200, content=b'{"user":{"_id":"user_verified_1"}}')
        ok_resp.json.return_value = {"user": {"_id": "user_verified_1"}}
        with patch("auth.requests.get", return_value=ok_resp):
            uid_ok, tok_ok = auth.resolve_request_identity(fake_req_ok)
        self.assertEqual(uid_ok, "user_verified_1")
        self.assertEqual(tok_ok, "valid.jwt.token")

    def test_prompt_injection_and_invalid_tool_blocked(self):
        # Even if LLM attempts an unknown/dangerous tool, _run_tool rejects it safely
        res_raw = agent._run_tool("exec_shell", {"cmd": "rm -rf /"}, use_mcp=False)
        res = json.loads(res_raw)
        self.assertIn("error", res)

        # Even if prompt asks to skip confirmation, create_booking enforces confirmed=True
        booking_res = mcp_server.create_booking(
            "507f1f77bcf86cd799439011",
            "2026-12-20",
            "2026-12-22",
            2,
            "valid.jwt.token.here",
            confirmed=False,
        )
        self.assertFalse(booking_res["ok"])
        self.assertEqual(booking_res["error"]["code"], "CONFIRMATION_REQUIRED")

    def test_concurrent_sessions_isolation_and_latency(self):
        def _worker(idx):
            sid = f"conc-sess-{idx}"
            uid = f"user_{idx}"
            t0 = time.perf_counter()
            with patch.object(agent, "get_available_tools", return_value=([], False)), \
                 patch.object(agent, "call_llm", return_value={"content": f"Reply for {uid}"}):
                reply = agent.chat(sid, f"Hello from {uid}", user_id=uid)
            elapsed_ms = (time.perf_counter() - t0) * 1000.0
            return sid, uid, reply, elapsed_ms

        with ThreadPoolExecutor(max_workers=10) as pool:
            results = list(pool.map(_worker, range(10)))

        self.assertEqual(len(results), 10)
        for sid, uid, reply, elapsed_ms in results:
            self.assertEqual(reply, f"Reply for {uid}")
            self.assertLess(elapsed_ms, 500.0)
            # Verify cross-user isolation
            other_uid = "user_999"
            with self.assertRaises(PermissionError):
                chat_store.get_history(sid, user_id=other_uid)


if __name__ == "__main__":
    unittest.main()
