"""Live integration, real transport (STDIO & Streamable HTTP), and concurrency tests."""
import asyncio
from datetime import date, timedelta
import json
import os
from pathlib import Path
import socket
import sys
import threading
import time
import unittest
from unittest.mock import MagicMock, patch

import requests
import uvicorn

CHATBOT_DIR = Path(__file__).resolve().parent.parent
if str(CHATBOT_DIR) not in sys.path:
    sys.path.insert(0, str(CHATBOT_DIR))

import agent  # noqa: E402
import mcp_server  # noqa: E402
from smartstayx_mcp.client import MCPClientError, SmartStayXMCPClient  # noqa: E402
from smartstayx_mcp.security import clear_auth_cache, rate_limiter  # noqa: E402

EXPRESS_URL = os.getenv("EXPRESS_API_BASE_URL", "http://127.0.0.1:3000").rstrip("/")
LIVE_CLERK_JWT = os.getenv("LIVE_CLERK_JWT", "").strip()
FUTURE_IN = (date.today() + timedelta(days=20)).isoformat()
FUTURE_OUT = (date.today() + timedelta(days=22)).isoformat()


def _express_is_up():
    try:
        r = requests.get(f"{EXPRESS_URL}/health", timeout=1.5)
        return r.status_code == 200
    except Exception:
        return False


def _free_port():
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def _mock_resp(status_code=200, json_data=None):
    resp = MagicMock()
    resp.status_code = status_code
    resp.json.return_value = json_data or {}
    return resp


class RealStreamableHTTPTransportTests(unittest.TestCase):
    """Real uvicorn Streamable HTTP MCP server + SmartStayXMCPClient over HTTP."""

    def test_streamable_http_auth_discovery_and_invocation(self):
        port = _free_port()
        secret = "live-test-mcp-secret-token"
        server_holder = {}

        def _run_server():
            with patch.dict(os.environ, {"MCP_HTTP_AUTH_TOKEN": secret}):
                asgi_app = mcp_server.create_streamable_http_app()
                config = uvicorn.Config(asgi_app, host="127.0.0.1", port=port, log_level="error")
                srv = uvicorn.Server(config)
                server_holder["srv"] = srv
                srv.run()

        t = threading.Thread(target=_run_server, daemon=True)
        t.start()

        base = f"http://127.0.0.1:{port}"
        for _ in range(40):
            try:
                hr = requests.get(f"{base}/health", timeout=0.5)
                if hr.status_code == 200:
                    break
            except Exception:
                time.sleep(0.1)

        try:
            health = requests.get(f"{base}/health", timeout=2.0).json()
            self.assertTrue(health["ok"])
            self.assertEqual(health["tools"], 31)

            # Missing token rejected
            async def _no_token():
                async with SmartStayXMCPClient(transport="streamable-http", http_url=f"{base}/mcp", timeout=5.0) as c:
                    await c.discover_tools()

            with self.assertRaises(MCPClientError):
                asyncio.run(_no_token())

            # Invalid token rejected
            async def _bad_token():
                async with SmartStayXMCPClient(
                    transport="streamable-http",
                    http_url=f"{base}/mcp",
                    http_headers={"Authorization": "Bearer wrong-token"},
                    timeout=5.0,
                ) as c:
                    await c.discover_tools()

            with self.assertRaises(MCPClientError):
                asyncio.run(_bad_token())

            # Valid token succeeds end-to-end over Streamable HTTP
            async def _valid():
                async with SmartStayXMCPClient(
                    transport="streamable-http",
                    http_url=f"{base}/mcp",
                    http_headers={"Authorization": f"Bearer {secret}"},
                    timeout=8.0,
                ) as c:
                    tools = await c.discover_tools()
                    resources = await c.list_resources()
                    prompts = await c.list_prompts()
                    fac = await c.call_tool("get_hotel_services", {})
                    return len(tools), len(resources), len(prompts), fac

            t_cnt, r_cnt, p_cnt, fac_res = asyncio.run(_valid())
            self.assertEqual(t_cnt, 31)
            self.assertEqual(r_cnt, 5)
            self.assertEqual(p_cnt, 6)
            self.assertTrue(fac_res["ok"])
            self.assertIn("Housekeeping", fac_res["data"]["services"])
        finally:
            if "srv" in server_holder:
                server_holder["srv"].should_exit = True
            t.join(timeout=3.0)


class ConcurrentIdempotencyTests(unittest.TestCase):
    def setUp(self):
        mcp_server.idempotency_store.clear()
        mcp_server.confirmation_manager.clear()
        clear_auth_cache()
        rate_limiter.clear()

    def test_concurrent_identical_idempotency_keys_execute_backend_once(self):
        room_id = "507f1f77bcf86cd799439011"
        booking_id = "507f1f77bcf86cd799439022"
        token = "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.valid.token"
        book_calls = {"count": 0}
        lock = threading.Lock()

        def _fake_request(method, url, **_kwargs):
            if url.endswith("/api/user"):
                return _mock_resp(200, {"user": {"id": "guest_concurrent", "role": "GUEST"}})
            if url.endswith("/api/bookings/check-availability"):
                return _mock_resp(200, {"isAvailable": True})
            if url.endswith("/api/bookings/calculate-price"):
                return _mock_resp(200, {"totalPrice": 500})
            if url.endswith("/api/bookings/book"):
                time.sleep(0.05)
                with lock:
                    book_calls["count"] += 1
                return _mock_resp(201, {"booking": {"_id": booking_id, "status": "confirmed"}, "message": "Booked"})
            return _mock_resp(404, {})

        with patch("mcp_server.requests.request", side_effect=_fake_request):
            prep = mcp_server.prepare_booking_confirmation(room_id, FUTURE_IN, FUTURE_OUT, 2, token)
            self.assertTrue(prep["ok"])
            cnf = prep["data"]["confirmation_token"]

            outcomes = []

            def _worker():
                res = mcp_server.create_booking(
                    room_id, FUTURE_IN, FUTURE_OUT, 2, token,
                    confirmed=True, confirmation_token=cnf, idempotency_key="same-idem-key-concurrent",
                )
                with lock:
                    outcomes.append(res)

            threads = [threading.Thread(target=_worker) for _ in range(5)]
            for th in threads:
                th.start()
            for th in threads:
                th.join()

        self.assertEqual(book_calls["count"], 1)
        self.assertTrue(all(o["ok"] and o["data"]["booking_id"] == booking_id for o in outcomes))


class LiveExpressMongoIntegrationTests(unittest.TestCase):
    """Live tests against running Express + MongoDB (skipped if Express is offline)."""

    @unittest.skipUnless(_express_is_up(), "Express backend not running at EXPRESS_API_BASE_URL")
    def test_live_public_discovery_pricing_and_invalid_jwt_via_stdio(self):
        async def _run():
            async with SmartStayXMCPClient(transport="stdio", timeout=15.0) as client:
                hotels = await client.call_tool("search_hotels", {"limit": 3})
                types_res = await client.call_tool("get_hotel_types", {})
                rooms = await client.call_tool("search_rooms", {"limit": 3})
                bad_auth = await client.call_tool("get_guest_profile", {"auth_token": "invalid.jwt.token"})
                return hotels, types_res, rooms, bad_auth

        hotels, types_res, rooms, bad_auth = asyncio.run(_run())
        self.assertTrue(hotels["ok"], hotels)
        self.assertTrue(types_res["ok"], types_res)
        self.assertTrue(rooms["ok"], rooms)
        self.assertFalse(bad_auth["ok"])
        self.assertEqual(bad_auth["error"]["code"], "UNAUTHORIZED")

        room_list = rooms["data"].get("rooms") or []
        if room_list:
            rid = room_list[0]["id"]
            avail = mcp_server.check_availability(rid, FUTURE_IN, FUTURE_OUT)
            price = mcp_server.calculate_price(rid, FUTURE_IN, FUTURE_OUT, guests=1)
            self.assertTrue(avail["ok"])
            self.assertTrue(price["ok"])

    @unittest.skipUnless(_express_is_up() and bool(LIVE_CLERK_JWT), "Requires running Express + LIVE_CLERK_JWT")
    def test_live_authenticated_guest_profile_and_history(self):
        prof = mcp_server.get_guest_profile(LIVE_CLERK_JWT)
        hist = mcp_server.get_guest_booking_history(LIVE_CLERK_JWT, limit=5)
        self.assertTrue(prof["ok"], prof)
        self.assertTrue(hist["ok"], hist)


if __name__ == "__main__":
    unittest.main()
