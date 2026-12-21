"""Automated tests for SmartStayX Hotel MCP Server tools and MCP Client."""
import asyncio
import sys
import unittest
from datetime import date, timedelta
from pathlib import Path
from unittest.mock import MagicMock, patch

import requests

CHATBOT_DIR = Path(__file__).resolve().parent.parent
if str(CHATBOT_DIR) not in sys.path:
    sys.path.insert(0, str(CHATBOT_DIR))

import mcp_client  # noqa: E402
import mcp_server  # noqa: E402

FUTURE_IN = (date.today() + timedelta(days=10)).isoformat()
FUTURE_OUT = (date.today() + timedelta(days=12)).isoformat()
VALID_OID_1 = "507f1f77bcf86cd799439011"
VALID_OID_2 = "507f1f77bcf86cd799439022"
VALID_TOKEN = "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.valid.token"


def _mock_resp(status_code=200, json_data=None):
    resp = MagicMock()
    resp.status_code = status_code
    resp.json.return_value = json_data or {}
    return resp


class MCPToolsUnitTests(unittest.TestCase):
    def setUp(self):
        mcp_server._IDEMPOTENCY_CACHE.clear()
        mcp_server.confirmation_manager.clear()
        from smartstayx_mcp.security import clear_auth_cache, rate_limiter
        clear_auth_cache()
        rate_limiter.clear()

    def test_search_hotels_valid_and_api_timeout(self):
        with patch("mcp_server.requests.request", return_value=_mock_resp(200, {
            "hotels": [{"_id": VALID_OID_1, "name": "Ocean Pearl", "city": "Galle", "rating": 4.8}]
        })):
            res = mcp_server.search_hotels(city="Galle", min_rating=4.5)
        self.assertTrue(res["ok"])
        self.assertEqual(res["data"]["count"], 1)
        self.assertEqual(res["data"]["hotels"][0]["name"], "Ocean Pearl")

        with patch("mcp_server.requests.request", side_effect=requests.Timeout("timed out")):
            err_res = mcp_server.search_hotels(city="Galle")
        self.assertFalse(err_res["ok"])
        self.assertEqual(err_res["error"]["code"], "API_TIMEOUT")

    def test_get_hotel_details_valid_and_invalid_id(self):
        invalid = mcp_server.get_hotel_details("bad-id")
        self.assertFalse(invalid["ok"])
        self.assertEqual(invalid["error"]["code"], "VALIDATION_ERROR")

        with patch("mcp_server.requests.request", return_value=_mock_resp(200, {
            "hotel": {"_id": VALID_OID_1, "name": "Ocean Pearl", "city": "Galle"}
        })):
            res = mcp_server.get_hotel_details(VALID_OID_1)
        self.assertTrue(res["ok"])
        self.assertEqual(res["data"]["name"], "Ocean Pearl")

    def test_check_availability_valid_and_invalid_dates(self):
        bad_dates = mcp_server.check_availability(VALID_OID_1, FUTURE_OUT, FUTURE_IN)
        self.assertFalse(bad_dates["ok"])
        self.assertEqual(bad_dates["error"]["code"], "VALIDATION_ERROR")

        with patch("mcp_server.requests.request", return_value=_mock_resp(200, {"isAvailable": True})):
            res = mcp_server.check_availability(VALID_OID_1, FUTURE_IN, FUTURE_OUT)
        self.assertTrue(res["ok"])
        self.assertTrue(res["data"]["is_available"])
        self.assertEqual(res["data"]["nights"], 2)

    def test_calculate_price_valid_and_invalid_guests(self):
        bad = mcp_server.calculate_price(VALID_OID_1, FUTURE_IN, FUTURE_OUT, guests=0)
        self.assertFalse(bad["ok"])
        self.assertEqual(bad["error"]["code"], "VALIDATION_ERROR")

        with patch("mcp_server.requests.request", return_value=_mock_resp(200, {
            "totalPrice": 560, "currency": "USD"
        })):
            res = mcp_server.calculate_price(VALID_OID_1, FUTURE_IN, FUTURE_OUT, guests=2)
        self.assertTrue(res["ok"])
        self.assertEqual(res["data"]["total_price"], 560)

    def test_get_hotel_facilities_and_policies_and_types(self):
        fac = mcp_server.get_hotel_facilities()
        self.assertTrue(fac["ok"])
        self.assertGreater(len(fac["data"]["facilities"]), 0)

        pol = mcp_server.get_hotel_policies()
        self.assertTrue(pol["ok"])
        self.assertGreater(len(pol["data"]["policies"]), 0)

        with patch("mcp_server.requests.request", return_value=_mock_resp(200, {
            "hotelTypes": [{"name": "Boutique", "slug": "boutique", "code": "BOUTIQUE", "hotelCount": 3}]
        })):
            types_res = mcp_server.get_hotel_types()
        self.assertTrue(types_res["ok"])
        self.assertEqual(types_res["data"]["hotel_types"][0]["code"], "BOUTIQUE")

    def test_get_booking_status_and_history_auth(self):
        unauth = mcp_server.get_booking_status(VALID_OID_2, "")
        self.assertFalse(unauth["ok"])
        self.assertEqual(unauth["error"]["code"], "UNAUTHORIZED")

        with patch("mcp_server.requests.request", side_effect=[
            _mock_resp(200, {"user": {"id": "user_1", "role": "GUEST"}}),
            _mock_resp(200, {"bookings": [{"_id": VALID_OID_2, "status": "confirmed", "isPaid": False, "totalPrice": 560}]}),
            _mock_resp(200, {"bookings": [{"_id": VALID_OID_2, "status": "confirmed", "isPaid": False, "totalPrice": 560}]}),
        ]):
            status_res = mcp_server.get_booking_status(VALID_OID_2, VALID_TOKEN)
            hist_res = mcp_server.get_guest_booking_history(VALID_TOKEN)
        self.assertTrue(status_res["ok"])
        self.assertEqual(status_res["data"]["status"], "confirmed")
        self.assertTrue(hist_res["ok"])
        self.assertEqual(len(hist_res["data"]["bookings"]), 1)

    def test_create_booking_safety_checks_and_idempotency(self):
        # 1. Must reject without explicit customer confirmation
        unconfirmed = mcp_server.create_booking(
            VALID_OID_1, FUTURE_IN, FUTURE_OUT, 2, VALID_TOKEN, confirmed=False
        )
        self.assertFalse(unconfirmed["ok"])
        self.assertEqual(unconfirmed["error"]["code"], "CONFIRMATION_REQUIRED")

        # 2. Must reject without valid auth token
        no_auth = mcp_server.create_booking(
            VALID_OID_1, FUTURE_IN, FUTURE_OUT, 2, "", confirmed=True
        )
        self.assertFalse(no_auth["ok"])
        self.assertEqual(no_auth["error"]["code"], "UNAUTHORIZED")

        # 3. Prepare server-side confirmation_token, then create booking with idempotency
        side_effects = [
            _mock_resp(200, {"user": {"id": "user_1", "role": "GUEST"}}),
            _mock_resp(200, {"isAvailable": True}),
            _mock_resp(200, {"totalPrice": 560}),
            _mock_resp(200, {"isAvailable": True}),
            _mock_resp(200, {"totalPrice": 560}),
            _mock_resp(201, {"booking": {"_id": VALID_OID_2, "status": "confirmed"}, "message": "Booked"}),
        ]
        with patch("mcp_server.requests.request", side_effect=side_effects) as mock_req:
            prep = mcp_server.prepare_booking_confirmation(
                VALID_OID_1, FUTURE_IN, FUTURE_OUT, 2, VALID_TOKEN
            )
            self.assertTrue(prep["ok"])
            cnf_token = prep["data"]["confirmation_token"]

            first = mcp_server.create_booking(
                VALID_OID_1, FUTURE_IN, FUTURE_OUT, 2, VALID_TOKEN,
                confirmed=True, confirmation_token=cnf_token, idempotency_key="idem-key-1"
            )
            # Second call with same idempotency_key must NOT hit backend again
            second = mcp_server.create_booking(
                VALID_OID_1, FUTURE_IN, FUTURE_OUT, 2, VALID_TOKEN,
                confirmed=True, confirmation_token=cnf_token, idempotency_key="idem-key-1"
            )
        self.assertTrue(first["ok"])
        self.assertEqual(first["data"]["booking_id"], VALID_OID_2)
        self.assertEqual(first["data"]["recalculated_total_price"], 560)
        self.assertEqual(first, second)
        self.assertEqual(mock_req.call_count, 6)

    def test_create_service_request_validation_and_success(self):
        bad_cat = mcp_server.create_service_request(VALID_OID_2, "invalid_cat", "Need towels", VALID_TOKEN)
        self.assertFalse(bad_cat["ok"])
        self.assertEqual(bad_cat["error"]["code"], "VALIDATION_ERROR")

        missing_details = mcp_server.create_service_request(VALID_OID_2, "housekeeping", "  ", VALID_TOKEN)
        self.assertFalse(missing_details["ok"])

        with patch("mcp_server.requests.request", side_effect=[
            _mock_resp(200, {"user": {"id": "user_1", "role": "GUEST"}}),
            _mock_resp(200, {"bookings": [{"_id": VALID_OID_2, "room": VALID_OID_1, "hotel": VALID_OID_1}]}),
            _mock_resp(201, {"requestId": VALID_OID_2, "status": "open", "message": "Service requested"}),
        ]):
            res = mcp_server.create_service_request(VALID_OID_2, "housekeeping", "Extra pillows", VALID_TOKEN)
        self.assertTrue(res["ok"])
        self.assertEqual(res["data"]["status"], "open")


class MCPClientStdioTests(unittest.TestCase):
    def test_live_stdio_discovery_resources_prompts_and_invocation(self):
        async def _run():
            async with mcp_client.SmartStayXMCPClient(timeout=15.0) as client:
                tools = await client.discover_tools()
                names = {t["name"] for t in tools}
                expected = {
                    "search_hotels", "search_hotels_by_location", "get_hotel_details",
                    "get_hotel_types", "get_hotel_facilities",
                    "search_rooms", "get_room_details", "check_availability",
                    "calculate_price", "compare_rooms",
                    "get_booking_status", "get_booking_details", "get_guest_booking_history",
                    "prepare_booking_confirmation", "create_booking", "cancel_booking", "modify_booking",
                    "get_hotel_services", "create_service_request", "get_service_request_status",
                    "cancel_service_request", "get_hotel_policies",
                    "plan_trip", "search_nearby_places", "get_local_recommendations", "get_travel_information",
                    "get_guest_profile", "get_guest_preferences", "update_guest_preferences",
                    "create_support_request", "get_support_request_status",
                }
                self.assertEqual(names, expected)

                schema = await client.get_tool_schema("create_booking")
                self.assertIn("properties", schema["inputSchema"])
                self.assertIn("confirmed", schema["inputSchema"]["properties"])
                self.assertIn("confirmation_token", schema["inputSchema"]["properties"])

                resources = await client.list_resources()
                self.assertEqual(len(resources), 5)

                prompts = await client.list_prompts()
                self.assertEqual(len(prompts), 6)

                fac_res = await client.call_tool("get_hotel_facilities", {})
                self.assertTrue(fac_res["ok"])
                self.assertGreater(len(fac_res["data"]["facilities"]), 0)

        asyncio.run(_run())

    def test_mcp_server_unavailable_and_invalid_responses(self):
        async def _run_missing():
            client = mcp_client.SmartStayXMCPClient(server_script="nonexistent_mcp_server.py")
            with self.assertRaises(mcp_client.MCPServerUnavailableError):
                await client.connect()

        asyncio.run(_run_missing())

        # Test invalid JSON tool response handling
        client = mcp_client.SmartStayXMCPClient()
        fake_session = MagicMock()
        bad_item = MagicMock()
        bad_item.text = "not-valid-json"
        fake_result = MagicMock()
        fake_result.isError = False
        fake_result.content = [bad_item]

        async def _fake_call_tool(_name, _args):
            return fake_result

        fake_session.call_tool = _fake_call_tool
        client._session = fake_session

        res = asyncio.run(client.call_tool("search_hotels", {}))
        self.assertFalse(res["ok"])
        self.assertEqual(res["error"]["code"], "INVALID_RESPONSE")


if __name__ == "__main__":
    unittest.main()
