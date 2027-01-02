"""Comprehensive MCP production-readiness tests: all 10 tools, schemas, auth isolation, and STDIO client."""

from __future__ import annotations

import asyncio
import json
import logging
import os
import sys
from pathlib import Path

import httpx
import pytest
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

from app.config.settings import Settings
from app.mcp.server import (
    GUEST_AUTH_TOOL_NAMES,
    PUBLIC_TOOL_NAMES,
    configure_stdio_logging,
    create_mcp_server,
)
from app.services.backend_client import BackendClient
from app.tools import HOTEL_TOOLS
from app.tools.context import auth_token

TEST_SETTINGS = Settings(gemini_api_key="test-key", backend_api_url="http://backend.test/api")


def _parse_mcp_result(result) -> dict:
    """Extract JSON payload from MCP call_tool result (TextContent list or tuple)."""
    contents = result[0] if isinstance(result, tuple) else getattr(result, "content", result)
    text = contents[0].text if isinstance(contents, list) else str(contents)
    return json.loads(text)


def _patch_all_backends(monkeypatch, handler) -> None:
    factory = lambda: BackendClient(settings=TEST_SETTINGS, transport=httpx.MockTransport(handler))
    for mod in (
        "app.tools.hotel_search",
        "app.tools.hotel_details",
        "app.tools.availability",
        "app.tools.pricing",
        "app.tools.hotel_policies",
        "app.tools.trip_planner",
        "app.tools.guest_actions",
    ):
        monkeypatch.setattr(f"{mod}.get_backend_client", factory)


def test_mcp_tool_classification_and_schemas():
    """Every HOTEL_TOOL is classified as public or guest-auth and never exposes token params."""
    registered_names = {t.name for t in HOTEL_TOOLS}
    assert PUBLIC_TOOL_NAMES.isdisjoint(GUEST_AUTH_TOOL_NAMES)
    assert PUBLIC_TOOL_NAMES | GUEST_AUTH_TOOL_NAMES == registered_names


async def test_mcp_server_list_tools_schemas_clean():
    mcp = create_mcp_server()
    tools = await mcp.list_tools()
    assert len(tools) == 10
    for tool in tools:
        assert (tool.description or "").strip()
        props = (tool.input_schema or {}).get("properties", {})
        assert "auth_token" not in props
        assert "token" not in props


async def test_all_10_mcp_tools_via_mcp_server(monkeypatch):
    """Exercise every public and guest-auth tool through MCPServer.call_tool()."""

    def handler(request: httpx.Request) -> httpx.Response:
        path = request.url.path
        auth = request.headers.get("authorization")
        if path.endswith("/hotels/search"):
            return httpx.Response(200, json={"success": True, "hotels": [{"_id": "h1", "name": "Palm Resort", "city": "Galle", "currency": "USD"}]})
        if path.endswith("/rooms"):
            return httpx.Response(200, json={"success": True, "rooms": [{"_id": "r1", "hotel": {"_id": "h1", "name": "Palm Resort", "city": "Galle"}, "roomType": "Deluxe", "pricePerNight": 180, "amenities": ["wifi"]}]})
        if path.endswith("/hotels/h1"):
            return httpx.Response(
                200,
                json={
                    "success": True,
                    "hotel": {
                        "_id": "h1",
                        "name": "Palm Resort",
                        "city": "Galle",
                        "address": "1 Beach Rd",
                        "description": "Oceanfront",
                        "currency": "USD",
                        "owner": "user_SECRET_OWNER",
                        "contact": "+94-11-555-0100",
                        "operationalSettings": {
                            "checkInTime": "14:00",
                            "checkOutTime": "12:00",
                            "cancellation": {"freeCancellationHours": 48, "penaltyPercent": 15},
                        },
                    },
                },
            )
        if path.endswith("/bookings/check-availability"):
            return httpx.Response(200, json={"success": True, "isAvailable": True})
        if path.endswith("/bookings/calculate-price"):
            return httpx.Response(200, json={"success": True, "pricing": {"nights": 2, "totalPrice": 360}})
        if path.endswith("/itinerary/generate"):
            assert auth == "Bearer guest-jwt-1"
            return httpx.Response(200, json={"success": True, "days": [{"day": 1, "stops": []}], "source": "google"})
        if path.endswith("/bookings/user"):
            assert auth == "Bearer guest-jwt-1"
            return httpx.Response(200, json={"success": True, "bookings": [{"_id": "bk-1001", "status": "confirmed", "isPaid": True}]})
        if path.endswith("/bookings/bk-1001"):
            assert auth == "Bearer guest-jwt-1"
            return httpx.Response(200, json={"success": True, "booking": {"_id": "bk-1001", "status": "confirmed", "isPaid": True}})
        if path.endswith("/services/request"):
            assert auth == "Bearer guest-jwt-1"
            return httpx.Response(201, json={"success": True, "message": "Housekeeping scheduled"})
        return httpx.Response(404, json={"success": False, "message": "Not found"})

    _patch_all_backends(monkeypatch, handler)
    mcp = create_mcp_server()

    # 1-6: Public & RAG tools (no auth token required)
    monkeypatch.delenv("SMARTSTAYX_GUEST_TOKEN", raising=False)
    res_search = _parse_mcp_result(await mcp.call_tool("search_hotels", {"city": "Galle"}))
    assert res_search["ok"] is True and res_search["data"]["hotels"][0]["hotelId"] == "h1"

    res_details = _parse_mcp_result(await mcp.call_tool("get_hotel_details", {"hotel_id": "h1"}))
    assert res_details["ok"] is True and "owner" not in json.dumps(res_details) and "contact" not in json.dumps(res_details)

    res_avail = _parse_mcp_result(await mcp.call_tool("check_room_availability", {"room_id": "r1", "check_in": "2026-12-28", "check_out": "2026-12-30"}))
    assert res_avail["ok"] is True and res_avail["data"]["isAvailable"] is True

    res_price = _parse_mcp_result(await mcp.call_tool("calculate_booking_price", {"room_id": "r1", "check_in": "2026-12-28", "check_out": "2026-12-30", "guests": 2}))
    assert res_price["ok"] is True and res_price["data"]["pricing"]["totalPrice"] == 360

    res_policy = _parse_mcp_result(await mcp.call_tool("get_hotel_policies", {"hotel_id": "h1"}))
    assert res_policy["ok"] is True and res_policy["data"]["freeCancellationHours"] == 48

    res_rag = _parse_mcp_result(await mcp.call_tool("search_hotel_knowledge", {"query": "cancellation policy"}))
    assert res_rag["ok"] is True and len(res_rag["data"]["matches"]) >= 1

    # 7-10: Guest-auth tools fail closed when unauthenticated
    for tool_name, args in (
        ("generate_trip_plan", {"destination": "Galle", "days": 2}),
        ("get_guest_bookings", {}),
        ("get_booking_status", {"booking_id": "bk-1001"}),
        ("request_hotel_service", {"booking_id": "bk-1001", "service_type": "housekeeping"}),
    ):
        denied = _parse_mcp_result(await mcp.call_tool(tool_name, args))
        assert denied["ok"] is False

    # 7-10: Authenticated via STDIO session env token (reset after each call)
    monkeypatch.setenv("SMARTSTAYX_GUEST_TOKEN", "guest-jwt-1")
    res_trip = _parse_mcp_result(await mcp.call_tool("generate_trip_plan", {"destination": "Galle", "days": 2}))
    assert res_trip["ok"] is True and res_trip["data"]["source"] == "google"

    res_hist = _parse_mcp_result(await mcp.call_tool("get_guest_bookings", {}))
    assert res_hist["ok"] is True and res_hist["data"]["bookings"][0]["bookingId"] == "bk-1001"

    res_status = _parse_mcp_result(await mcp.call_tool("get_booking_status", {"booking_id": "bk-1001"}))
    assert res_status["ok"] is True and res_status["data"]["status"] == "confirmed"

    res_svc = _parse_mcp_result(await mcp.call_tool("request_hotel_service", {"booking_id": "bk-1001", "service_type": "housekeeping"}))
    assert res_svc["ok"] is True and res_svc["data"]["requested"] is True
    assert auth_token.get() is None


async def test_mcp_backend_outage_graceful_error_handling(monkeypatch):
    def down_handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("connection refused", request=request)

    _patch_all_backends(monkeypatch, down_handler)
    monkeypatch.setenv("SMARTSTAYX_GUEST_TOKEN", "guest-jwt-1")
    mcp = create_mcp_server()

    for tool_name, args in (
        ("search_hotels", {"city": "Colombo"}),
        ("get_hotel_details", {"hotel_id": "h1"}),
        ("check_room_availability", {"room_id": "r1", "check_in": "2026-12-28", "check_out": "2026-12-30"}),
        ("calculate_booking_price", {"room_id": "r1", "check_in": "2026-12-28", "check_out": "2026-12-30"}),
        ("get_hotel_policies", {"hotel_id": "h1"}),
        ("generate_trip_plan", {"destination": "Colombo", "days": 2}),
        ("get_guest_bookings", {}),
        ("get_booking_status", {"booking_id": "bk-1001"}),
        ("request_hotel_service", {"booking_id": "bk-1001", "service_type": "housekeeping"}),
    ):
        res = _parse_mcp_result(await mcp.call_tool(tool_name, args))
        assert res["ok"] is False
        assert "traceback" not in res["error"].lower()
        assert "guest-jwt-1" not in res["error"]


async def test_concurrent_mcp_request_isolation(monkeypatch):
    """Concurrent MCP calls for different users must never cross-contaminate auth_token."""
    monkeypatch.delenv("SMARTSTAYX_GUEST_TOKEN", raising=False)

    async def handler(request: httpx.Request) -> httpx.Response:
        await asyncio.sleep(0.01)
        token = (request.headers.get("authorization") or "").replace("Bearer ", "")
        return httpx.Response(200, json={"success": True, "bookings": [{"_id": f"bk-for-{token}", "status": "confirmed"}]})

    _patch_all_backends(monkeypatch, handler)
    mcp = create_mcp_server()

    async def run_for_user(tok: str | None) -> dict:
        handle = auth_token.set(tok)
        try:
            return _parse_mcp_result(await mcp.call_tool("get_guest_bookings", {}))
        finally:
            auth_token.reset(handle)

    res_a, res_b, res_anon = await asyncio.gather(
        run_for_user("user-A-jwt"),
        run_for_user("user-B-jwt"),
        run_for_user(None),
    )

    assert res_a["ok"] is True and res_a["data"]["bookings"][0]["bookingId"] == "bk-for-user-A-jwt"
    assert res_b["ok"] is True and res_b["data"]["bookings"][0]["bookingId"] == "bk-for-user-B-jwt"
    assert res_anon["ok"] is False
    assert auth_token.get() is None


def test_stdio_logging_never_writes_to_stdout():
    root = logging.getLogger()
    stdout_handler = logging.StreamHandler(sys.stdout)
    root.addHandler(stdout_handler)
    try:
        configure_stdio_logging()
        for h in root.handlers:
            if isinstance(h, logging.StreamHandler):
                assert h.stream is not sys.stdout
    finally:
        if stdout_handler in root.handlers:
            root.removeHandler(stdout_handler)


async def test_independent_stdio_mcp_client_end_to_end():
    """Spawn python -m app.mcp.server over real STDIO and exercise an independent ClientSession."""
    ai_root = Path(__file__).resolve().parent.parent
    env = {k: v for k, v in os.environ.items() if k != "SMARTSTAYX_GUEST_TOKEN"}
    params = StdioServerParameters(
        command=sys.executable,
        args=["-m", "app.mcp"],
        cwd=str(ai_root),
        env=env,
    )
    async with stdio_client(params) as (read_stream, write_stream):
        async with ClientSession(read_stream, write_stream) as session:
            init = await session.initialize()
            assert init.server_info.name == "SmartStayX-AI"

            listed = await session.list_tools()
            assert len(listed.tools) == 10

            rag = await session.call_tool("search_hotel_knowledge", {"query": "cancellation"})
            rag_json = _parse_mcp_result(rag)
            assert rag_json["ok"] is True
            assert len(rag_json["data"]["matches"]) >= 1

            denied = await session.call_tool("get_guest_bookings", {})
            denied_json = _parse_mcp_result(denied)
            assert denied_json["ok"] is False
            assert "sign in" in denied_json["error"].lower()
