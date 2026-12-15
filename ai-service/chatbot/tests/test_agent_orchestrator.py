"""Tests for AI Agent Orchestrator: intents, MCP tool calling, memory, Tamil/English, and reliability."""
import json
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

import requests

CHATBOT_DIR = Path(__file__).resolve().parent.parent
if str(CHATBOT_DIR) not in sys.path:
    sys.path.insert(0, str(CHATBOT_DIR))

import agent  # noqa: E402
import chat_store  # noqa: E402
import db  # noqa: E402
from mcp_client import MCPServerUnavailableError  # noqa: E402
from test_chatbot_db import FakeClient  # noqa: E402


class AgentOrchestratorTests(unittest.TestCase):
    def setUp(self):
        self.fake_client = FakeClient()
        db._client = self.fake_client
        self.env_patch = patch.dict(
            os.environ,
            {
                "MONGODB_URI": "mongodb://localhost:27017/SmartStayX",
                "MONGODB_DB_NAME": "SmartStayX",
                "CHATBOT_DB_NAME": "SmartStayX_Chatbot",
                "MCP_IN_PROCESS": "false",
            },
        )
        self.env_patch.start()
        db.init_db()

    def tearDown(self):
        self.env_patch.stop()
        db._client = None

    def test_mcp_schema_hides_auth_token_from_llm(self):
        mcp_tool = {
            "name": "create_booking",
            "description": "Create booking",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "room_id": {"type": "string"},
                    "auth_token": {"type": "string"},
                },
                "required": ["room_id", "auth_token"],
            },
        }
        converted = agent._mcp_schema_to_llm_tool(mcp_tool)
        params = converted["function"]["parameters"]
        self.assertNotIn("auth_token", params["properties"])
        self.assertNotIn("auth_token", params["required"])
        self.assertIn("room_id", params["properties"])

    def test_multi_turn_english_conversation_and_mcp_tool_execution(self):
        prompts = [
            "I need a hotel in Colombo.",
            "Show me cheaper hotels.",
            "Does it have a swimming pool?",
            "Can I book two rooms?",
            "How much will it cost?",
            "Show my booking status.",
        ]
        tool_sequence = [
            ("search_hotels", {"city": "Colombo"}, {"ok": True, "data": {"hotels": [{"name": "Colombo Bay"}]}}),
            ("search_hotels", {"city": "Colombo"}, {"ok": True, "data": {"hotels": [{"name": "Colombo Inn"}]}}),
            ("get_hotel_facilities", {}, {"ok": True, "data": {"facilities": ["Infinity swimming pool"]}}),
            ("check_availability", {"room_id": "507f1f77bcf86cd799439011", "check_in_date": "2026-12-20", "check_out_date": "2026-12-22"}, {"ok": True, "data": {"is_available": True}}),
            ("calculate_price", {"room_id": "507f1f77bcf86cd799439011", "check_in_date": "2026-12-20", "check_out_date": "2026-12-22", "guests": 2}, {"ok": True, "data": {"total_price": 320}}),
            ("get_guest_booking_history", {}, {"ok": True, "data": {"bookings": [{"booking_id": "b1", "status": "confirmed"}]}}),
        ]

        with patch.object(agent, "get_available_tools", return_value=([], True)), \
             patch.object(agent, "_call_mcp_tool_async") as mock_mcp:
            for idx, (prompt, (t_name, t_args, t_res)) in enumerate(zip(prompts, tool_sequence), start=1):
                mock_mcp.return_value = t_res
                llm_responses = [
                    {
                        "content": "",
                        "tool_calls": [{
                            "id": f"call_{idx}",
                            "function": {"name": t_name, "arguments": json.dumps(t_args)},
                        }],
                    },
                    {"content": f"Grounded reply {idx} for {t_name}"},
                ]
                with patch.object(agent, "call_llm", side_effect=llm_responses):
                    reply = agent.chat("sess-conv-en", prompt, user_id="user_en", auth_token="jwt-secret-token")
                self.assertIn(f"Grounded reply {idx}", reply)

        # Verify auth_token was injected server-side for get_guest_booking_history
        last_call_args = mock_mcp.call_args[0]
        self.assertEqual(last_call_args[0], "get_guest_booking_history")
        self.assertEqual(last_call_args[1]["auth_token"], "jwt-secret-token")

        # Verify persistent conversation memory retained all 6 user turns
        history = chat_store.get_history("sess-conv-en", user_id="user_en", limit=50)
        user_msgs = [m["content"] for m in history if m["role"] == "user"]
        self.assertEqual(user_msgs, prompts)

    def test_tamil_conversation_persistence(self):
        tamil_prompt = "கொழும்பில் ஒரு ஹோட்டல் வேண்டும்"
        tamil_reply = "கொழும்பில் உள்ள SmartStayX ஹோட்டல்கள் இதோ."
        with patch.object(agent, "get_available_tools", return_value=([], True)), \
             patch.object(agent, "call_llm", return_value={"content": tamil_reply}):
            reply = agent.chat("sess-ta", tamil_prompt, user_id="user_ta", language="ta")
        self.assertEqual(reply, tamil_reply)

        hist = chat_store.get_history("sess-ta", user_id="user_ta")
        self.assertEqual(hist[0]["language"], "ta")
        self.assertEqual(hist[0]["content"], tamil_prompt)

    def test_llm_503_504_retries_and_graceful_fallback(self):
        resp_503 = MagicMock(status_code=503)
        resp_200 = MagicMock(status_code=200)
        resp_200.json.return_value = {"choices": [{"message": {"content": "Recovered!"}}]}

        with patch("agent.time.sleep"), \
             patch("agent.requests.post", side_effect=[resp_503, resp_200]) as mock_post:
            msg = agent.call_llm([{"role": "user", "content": "Hi"}], tools=[])
        self.assertEqual(msg["content"], "Recovered!")
        self.assertEqual(mock_post.call_count, 2)

        resp_504 = MagicMock(status_code=504)
        with patch("agent.time.sleep"), \
             patch("agent.requests.post", return_value=resp_504):
            with self.assertRaises(agent.LLMUnavailableError):
                agent.call_llm([{"role": "user", "content": "Hi"}], tools=[])

        with patch.object(agent, "get_available_tools", return_value=([], False)), \
             patch.object(agent, "call_llm", side_effect=requests.Timeout("timeout")):
            fallback = agent.chat("sess-timeout", "Hello")
        self.assertIn("Sorry", fallback)

    def test_non_idempotent_booking_never_retries_blindly_on_mcp_failure(self):
        with patch.object(agent, "_call_mcp_tool_async", side_effect=MCPServerUnavailableError("down")) as mock_mcp:
            raw = agent._run_tool(
                "create_booking",
                {"room_id": "507f1f77bcf86cd799439011", "confirmed": True},
                use_mcp=True,
                auth_token="jwt-token",
            )
        parsed = json.loads(raw)
        self.assertFalse(parsed["ok"])
        self.assertEqual(parsed["error"]["code"], "BOOKING_SERVICE_UNAVAILABLE")
        self.assertEqual(mock_mcp.call_count, 1)


if __name__ == "__main__":
    unittest.main()
