"""Comprehensive production & security tests for SmartStayX modular MCP architecture."""
import asyncio
import json
import os
import sys
import threading
import time
import unittest
from datetime import date, timedelta
from pathlib import Path
from unittest.mock import MagicMock, patch

import requests

CHATBOT_DIR = Path(__file__).resolve().parent.parent
if str(CHATBOT_DIR) not in sys.path:
    sys.path.insert(0, str(CHATBOT_DIR))

import agent  # noqa: E402
import mcp_server  # noqa: E402
from smartstayx_mcp.client import MCPToolTimeoutError, SmartStayXMCPClient  # noqa: E402
from smartstayx_mcp.schemas import mcp_tool_to_llm_schema, validate_tool_arguments  # noqa: E402
from smartstayx_mcp.security import (  # noqa: E402
    AuthContext,
    ConfirmationManager,
    clear_auth_cache,
    enforce_hotel_access,
    rate_limiter,
    require_roles,
    resolve_auth_context,
    validate_booking_ownership,
)

FUTURE_IN = (date.today() + timedelta(days=14)).isoformat()
FUTURE_OUT = (date.today() + timedelta(days=16)).isoformat()
OID_HOTEL = "507f1f77bcf86cd799439011"
OID_ROOM_1 = "507f1f77bcf86cd799439012"
OID_ROOM_2 = "507f1f77bcf86cd799439013"
OID_BOOKING = "507f1f77bcf86cd799439014"
OID_REQ = "507f1f77bcf86cd799439015"
OID_CONV = "507f1f77bcf86cd799439016"
VALID_TOKEN = "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.valid.token"


def _mock_resp(status_code=200, json_data=None):
    resp = MagicMock()
    resp.status_code = status_code
    resp.json.return_value = json_data or {}
    return resp


class MCPProductionToolGroupTests(unittest.TestCase):
    def setUp(self):
        mcp_server.idempotency_store.clear()
        mcp_server.confirmation_manager.clear()
        clear_auth_cache()
        rate_limiter.clear()

    def test_room_discovery_tools_and_compare(self):
        with patch("mcp_server.requests.request", side_effect=[
            _mock_resp(200, {"rooms": [{"_id": OID_ROOM_1, "roomType": "Deluxe", "pricePerNight": 220}]}),
            _mock_resp(200, {"room": {"_id": OID_ROOM_1, "roomType": "Deluxe", "pricePerNight": 220}}),
            _mock_resp(200, {"room": {"_id": OID_ROOM_1, "roomType": "Deluxe", "pricePerNight": 220}}),
            _mock_resp(200, {"room": {"_id": OID_ROOM_2, "roomType": "Suite", "pricePerNight": 350}}),
        ]):
            sr = mcp_server.search_rooms(hotel_id=OID_HOTEL, guests=2)
            rd = mcp_server.get_room_details(OID_ROOM_1)
            cmp_res = mcp_server.compare_rooms([OID_ROOM_1, OID_ROOM_2])
        self.assertTrue(sr["ok"])
        self.assertEqual(sr["data"]["count"], 1)
        self.assertTrue(rd["ok"])
        self.assertEqual(rd["data"]["room_type"], "Deluxe")
        self.assertTrue(cmp_res["ok"])
        self.assertEqual(cmp_res["data"]["count"], 2)

        bad_cmp = mcp_server.compare_rooms([OID_ROOM_1])
        self.assertFalse(bad_cmp["ok"])
        self.assertEqual(bad_cmp["error"]["code"], "VALIDATION_ERROR")

    def test_booking_details_modify_and_cancel(self):
        with patch("mcp_server.requests.request", side_effect=[
            _mock_resp(200, {"user": {"id": "guest_1", "role": "GUEST"}}),
            _mock_resp(200, {"bookings": [{"_id": OID_BOOKING, "user": "guest_1", "status": "confirmed", "totalPrice": 400}]}),
            _mock_resp(200, {"bookings": [{"_id": OID_BOOKING, "user": "guest_1", "status": "confirmed"}]}),
            _mock_resp(200, {"booking": {"_id": OID_BOOKING, "status": "confirmed", "totalPrice": 450}, "message": "Modified"}),
            _mock_resp(200, {"bookings": [{"_id": OID_BOOKING, "user": "guest_1", "status": "confirmed"}]}),
            _mock_resp(200, {"booking": {"_id": OID_BOOKING, "status": "cancelled"}, "message": "Cancelled"}),
        ]):
            det = mcp_server.get_booking_details(OID_BOOKING, VALID_TOKEN)
            mod = mcp_server.modify_booking(OID_BOOKING, VALID_TOKEN, guests=3, confirmed=True)
            can = mcp_server.cancel_booking(OID_BOOKING, VALID_TOKEN, confirmed=True)
        self.assertTrue(det["ok"])
        self.assertEqual(det["data"]["total_price"], 400)
        self.assertTrue(mod["ok"])
        self.assertEqual(mod["data"]["total_price"], 450)
        self.assertTrue(can["ok"])
        self.assertEqual(can["data"]["status"], "cancelled")

    def test_guest_services_and_hotel_services(self):
        hs = mcp_server.get_hotel_services()
        self.assertTrue(hs["ok"])
        self.assertIn("Housekeeping", hs["data"]["services"])

        with patch("mcp_server.requests.request", side_effect=[
            _mock_resp(200, {"user": {"id": "owner_1", "role": "HOTEL_OWNER", "hotelIds": [OID_HOTEL]}}),
            _mock_resp(200, {"requests": [{"_id": OID_REQ, "serviceType": "Housekeeping", "status": "assigned"}]}),
            _mock_resp(200, {"message": "Updated"}),
        ]):
            st = mcp_server.get_service_request_status(OID_REQ, VALID_TOKEN, hotel_id=OID_HOTEL)
            ca = mcp_server.cancel_service_request(OID_REQ, VALID_TOKEN, confirmed=True)
        self.assertTrue(st["ok"])
        self.assertEqual(st["data"]["status"], "assigned")
        self.assertTrue(ca["ok"])
        self.assertEqual(ca["data"]["status"], "cancelled")

    def test_trip_planning_and_places_and_routes(self):
        with patch("mcp_server.requests.request", side_effect=[
            _mock_resp(200, {"places": [{"name": "Galle Fort"}]}),
            _mock_resp(200, {"route": {"distance": "120 km", "duration": "2h"}}),
        ]):
            pl = mcp_server.search_nearby_places(destination="Galle", place_type="attractions")
            tr = mcp_server.get_travel_information("Colombo", "Galle")
        self.assertTrue(pl["ok"])
        self.assertEqual(pl["data"]["places"][0]["name"], "Galle Fort")
        self.assertTrue(tr["ok"])
        self.assertEqual(tr["data"]["route"]["distance"], "120 km")

        recs = mcp_server.get_local_recommendations(category="any", preference="beach")
        self.assertTrue(recs["ok"])
        self.assertEqual(recs["data"]["source"], "curated")

    def test_guest_profile_preferences_and_support(self):
        with patch("mcp_server.requests.request", side_effect=[
            _mock_resp(200, {"user": {"id": "guest_1", "name": "Afrij", "role": "GUEST"}}),
            _mock_resp(200, {"user": {"id": "guest_1", "name": "Afrij", "role": "GUEST"}, "profile": {"preferredLanguage": "en", "preferredCurrency": "USD"}}),
            _mock_resp(200, {"user": {"id": "guest_1", "name": "Afrij", "role": "GUEST"}, "profile": {"preferredLanguage": "en", "preferredCurrency": "USD", "preferences": {"roomType": "Suite"}}}),
            _mock_resp(200, {"user": {"id": "guest_1", "name": "Afrij", "role": "GUEST"}, "profile": {"preferredLanguage": "en", "preferredCurrency": "USD", "preferences": {}}}),
            _mock_resp(200, {"message": "Profile updated"}),
            _mock_resp(200, {"conversation": {"_id": OID_CONV, "status": "open"}}),
            _mock_resp(200, {"message": "Sent"}),
            _mock_resp(200, {"conversation": {"_id": OID_CONV, "status": "open", "subject": "Late check-in", "messages": [{"text": "Hi"}]}}),
        ]):
            prof = mcp_server.get_guest_profile(VALID_TOKEN)
            prefs = mcp_server.get_guest_preferences(VALID_TOKEN)
            upd = mcp_server.update_guest_preferences(VALID_TOKEN, preferred_language="ta", room_type="Ocean Suite")
            sup = mcp_server.create_support_request(OID_BOOKING, "Late check-in", VALID_TOKEN, message="Arriving 11 PM")
            sup_st = mcp_server.get_support_request_status(OID_CONV, VALID_TOKEN)
        self.assertTrue(prof["ok"])
        self.assertEqual(prof["data"]["name"], "Afrij")
        self.assertTrue(prefs["ok"])
        self.assertEqual(prefs["data"]["preferences"]["roomType"], "Suite")
        self.assertTrue(upd["ok"])
        self.assertEqual(upd["data"]["profile"]["preferredLanguage"], "ta")
        self.assertTrue(sup["ok"])
        self.assertEqual(sup["data"]["conversation_id"], OID_CONV)
        self.assertTrue(sup_st["ok"])
        self.assertEqual(sup_st["data"]["message_count"], 1)


class MCPSecurityAndBookingSafetyTests(unittest.TestCase):
    def setUp(self):
        mcp_server.idempotency_store.clear()
        mcp_server.confirmation_manager.clear()
        clear_auth_cache()
        rate_limiter.clear()

    def test_express_http200_success_false_rejected_as_unauthorized(self):
        with patch("mcp_server.requests.request", return_value=_mock_resp(200, {"success": False, "message": "not authenticated"})):
            with self.assertRaises(PermissionError):
                resolve_auth_context(VALID_TOKEN, use_cache=False)

    def test_rbac_hotel_access_and_booking_ownership(self):
        guest_ctx = AuthContext(user_id="u_guest", role="GUEST")
        owner_ctx = AuthContext(user_id="u_owner", role="HOTEL_OWNER", hotel_ids=(OID_HOTEL,))
        with self.assertRaises(PermissionError):
            require_roles(guest_ctx, {"HOTEL_OWNER"})
        with self.assertRaises(PermissionError):
            enforce_hotel_access(guest_ctx, OID_HOTEL)
        with self.assertRaises(PermissionError):
            enforce_hotel_access(owner_ctx, OID_ROOM_1)
        self.assertTrue(enforce_hotel_access(owner_ctx, OID_HOTEL))

        with self.assertRaises(PermissionError):
            validate_booking_ownership({"user": "other_user"}, guest_ctx)
        self.assertTrue(validate_booking_ownership({"user": "u_guest"}, guest_ctx))

    def test_confirmed_true_without_server_token_rejected(self):
        with patch("mcp_server.requests.request", side_effect=[
            _mock_resp(200, {"user": {"id": "guest_1", "role": "GUEST"}}),
            _mock_resp(200, {"isAvailable": True}),
            _mock_resp(200, {"totalPrice": 500}),
        ]):
            res = mcp_server.create_booking(
                OID_ROOM_1, FUTURE_IN, FUTURE_OUT, 2, VALID_TOKEN, confirmed=True
            )
        self.assertFalse(res["ok"])
        self.assertEqual(res["error"]["code"], "CONFIRMATION_REQUIRED")

    def test_confirmation_token_expiry_tamper_and_concurrency(self):
        mgr = ConfirmationManager(ttl_seconds=1)
        tok, _ = mgr.issue(
            user_id="u1", room_id=OID_ROOM_1, check_in_date=FUTURE_IN,
            check_out_date=FUTURE_OUT, guests=2, total_price=500.0, payment_method="Pay At Hotel"
        )
        # Wrong user rejected
        with self.assertRaises(PermissionError):
            mgr.verify_and_consume(
                tok, user_id="u2", room_id=OID_ROOM_1, check_in_date=FUTURE_IN,
                check_out_date=FUTURE_OUT, guests=2, total_price=500.0, payment_method="Pay At Hotel"
            )
        # Parameter change rejected
        with self.assertRaises(ValueError):
            mgr.verify_and_consume(
                tok, user_id="u1", room_id=OID_ROOM_1, check_in_date=FUTURE_IN,
                check_out_date=FUTURE_OUT, guests=3, total_price=500.0, payment_method="Pay At Hotel"
            )
        # Concurrent consumption: exactly one thread wins
        results = []
        lock = threading.Lock()

        def _worker():
            try:
                mgr.verify_and_consume(
                    tok, user_id="u1", room_id=OID_ROOM_1, check_in_date=FUTURE_IN,
                    check_out_date=FUTURE_OUT, guests=2, total_price=500.0, payment_method="Pay At Hotel"
                )
                with lock:
                    results.append("ok")
            except PermissionError:
                with lock:
                    results.append("rejected")

        threads = [threading.Thread(target=_worker) for _ in range(5)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()
        self.assertEqual(results.count("ok"), 1)
        self.assertEqual(results.count("rejected"), 4)

        # Expired token rejected
        tok2, _ = mgr.issue(
            user_id="u1", room_id=OID_ROOM_1, check_in_date=FUTURE_IN,
            check_out_date=FUTURE_OUT, guests=2, total_price=500.0, payment_method="Pay At Hotel"
        )
        time.sleep(1.1)
        with self.assertRaises(PermissionError):
            mgr.verify_and_consume(
                tok2, user_id="u1", room_id=OID_ROOM_1, check_in_date=FUTURE_IN,
                check_out_date=FUTURE_OUT, guests=2, total_price=500.0, payment_method="Pay At Hotel"
            )


class MCPResourcesPromptsSchemasAndTransportsTests(unittest.TestCase):
    def test_all_resources_and_prompts_registered(self):
        self.assertEqual(len(mcp_server.registry.resources), 5)
        self.assertEqual(len(mcp_server.registry.prompts), 6)
        self.assertEqual(len(mcp_server.registry.tools), 31)

        for uri, spec in mcp_server.registry.resources.items():
            raw = spec.fn()
            parsed = json.loads(raw)
            self.assertIsInstance(parsed, dict, f"Resource {uri} must return valid JSON object")

        for name, spec in mcp_server.registry.prompts.items():
            if name == "concierge_booking_prompt":
                out = spec.fn("Ocean Pearl", FUTURE_IN, FUTURE_OUT)
            elif name == "hotel_discovery_prompt":
                out = spec.fn("Galle")
            elif name == "booking_modification_prompt":
                out = spec.fn(OID_BOOKING, "change dates")
            elif name == "trip_planning_prompt":
                out = spec.fn("Kandy", FUTURE_IN, FUTURE_OUT)
            elif name == "guest_support_prompt":
                out = spec.fn(OID_BOOKING, "towels")
            else:
                out = spec.fn()
            self.assertTrue(isinstance(out, str) and len(out) > 20)

    def test_schema_conversion_and_validation(self):
        llm_tools = mcp_server.registry.get_llm_tools()
        self.assertEqual(len(llm_tools), 31)
        for t in llm_tools:
            props = t["function"]["parameters"]["properties"]
            self.assertNotIn("auth_token", props)

        desc = next(d for d in mcp_server.registry.get_tool_descriptors() if d["name"] == "calculate_price")
        ok_valid, err_msg = validate_tool_arguments(desc, {
            "room_id": OID_ROOM_1, "check_in_date": FUTURE_IN, "check_out_date": FUTURE_OUT, "guests": 2
        })
        self.assertTrue(ok_valid)
        self.assertIsNone(err_msg)

        bad_valid, bad_msg = validate_tool_arguments(desc, {"room_id": OID_ROOM_1})
        self.assertFalse(bad_valid)
        self.assertIn("Missing required argument", bad_msg)

    def test_client_timeout_handling(self):
        client = SmartStayXMCPClient(timeout=0.05)
        fake_session = MagicMock()

        async def _slow_call(_name, _args):
            await asyncio.sleep(0.5)
            return MagicMock()

        fake_session.call_tool = _slow_call
        client._session = fake_session
        with self.assertRaises(MCPToolTimeoutError):
            asyncio.run(client.call_tool("search_hotels", {}, timeout=0.05))

    def test_streamable_http_app_auth_guard(self):
        with patch.dict(os.environ, {"MCP_HTTP_AUTH_TOKEN": "top-secret-mcp-token"}):
            asgi_app = mcp_server.create_streamable_http_app()
            sent = []

            async def _receive():
                return {"type": "http.request", "body": b"", "more_body": False}

            async def _send(msg):
                sent.append(msg)

            scope = {"type": "http", "method": "POST", "path": "/mcp", "headers": []}
            asyncio.run(asgi_app(scope, _receive, _send))
            self.assertEqual(sent[0]["status"], 401)

    def test_agent_in_process_and_stdio_integration(self):
        tools, ready = agent.get_available_tools()
        self.assertTrue(ready)
        self.assertGreaterEqual(len(tools), 31)
        with patch("mcp_server.requests.request", side_effect=requests.Timeout("slow")):
            res_json = agent._run_tool("search_hotels", {"city": "Galle"}, use_mcp=True)
        res = json.loads(res_json)
        self.assertFalse(res["ok"])
        self.assertEqual(res["error"]["code"], "API_TIMEOUT")


if __name__ == "__main__":
    unittest.main()
