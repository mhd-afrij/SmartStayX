"""Integration and regression tests for centralized RAG, chat memory, guest tools, and FastMCP."""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone

import httpx

from app.mcp.server import create_mcp_server
from app.services.backend_client import BackendClient
from app.services.chat_store import (
    _is_expired,
    load_conversation_history,
    save_conversation_turn,
)
from app.services.rag import format_rag_context, retrieve_knowledge
from app.tools import HOTEL_TOOLS
from app.tools.context import auth_token
from app.tools.guest_actions import get_booking_status, get_guest_bookings, request_hotel_service
from app.tools.knowledge import search_hotel_knowledge


def test_rag_enforces_hotel_scoping_and_returns_relevant_chunks():
    custom_chunks = [
        {"hotel_id": "global", "title": "Global", "category": "policy", "text": "Free cancellation 48 hours."},
        {"hotel_id": "h1", "title": "Hotel 1", "category": "policy", "text": "Hotel 1 pool closes 22:00."},
        {"hotel_id": "h2", "title": "Hotel 2", "category": "policy", "text": "Hotel 2 secret VIP code 999."},
    ]
    results = retrieve_knowledge("pool cancellation", hotel_id="h1", chunks=custom_chunks)
    hotels = {r["hotel_id"] for r in results}
    assert "h2" not in hotels
    assert "h1" in hotels or "global" in hotels

    formatted = format_rag_context(results)
    assert all({"title", "category", "hotelId", "excerpt", "score"} <= set(row) for row in formatted)


async def test_search_hotel_knowledge_tool_returns_json():
    payload = json.loads(await search_hotel_knowledge.ainvoke({"query": "cancellation policy"}))
    assert payload["ok"] is True
    assert len(payload["data"]["matches"]) >= 1


def test_chat_store_gracefully_noops_without_mongodb_uri(monkeypatch):
    monkeypatch.setenv("MONGODB_URI", "")
    assert load_conversation_history("conv-1") == []
    save_conversation_turn("conv-1", user_message="hi", assistant_reply="hello")


def test_chat_store_expiry_helper():
    past = datetime.now(timezone.utc) - timedelta(minutes=1)
    future = datetime.now(timezone.utc) + timedelta(minutes=10)
    assert _is_expired({"expires_at": past}) is True
    assert _is_expired({"expires_at": future}) is False


async def test_guest_action_tools_require_auth_and_validate_inputs(monkeypatch):
    token_handle = auth_token.set(None)
    try:
        res = json.loads(await get_guest_bookings.ainvoke({}))
        assert res["ok"] is False and "sign in" in res["error"].lower()
    finally:
        auth_token.reset(token_handle)

    async def handler(request: httpx.Request) -> httpx.Response:
        assert request.headers.get("authorization") == "Bearer guest-jwt"
        if request.url.path.endswith("/bookings/user"):
            return httpx.Response(200, json={"success": True, "bookings": [{"_id": "booking-1", "status": "confirmed", "isPaid": True}]})
        if request.url.path.endswith("/bookings/booking-1"):
            return httpx.Response(200, json={"success": True, "booking": {"_id": "booking-1", "status": "confirmed", "isPaid": False}})
        return httpx.Response(201, json={"success": True, "message": "Created"})

    client = BackendClient(transport=httpx.MockTransport(handler))
    monkeypatch.setattr("app.tools.guest_actions.get_backend_client", lambda: client)

    token_handle = auth_token.set("guest-jwt")
    try:
        bookings = json.loads(await get_guest_bookings.ainvoke({}))
        assert bookings["ok"] is True and bookings["data"]["bookings"][0]["bookingId"] == "booking-1"

        status = json.loads(await get_booking_status.ainvoke({"booking_id": "booking-1"}))
        assert status["ok"] is True and status["data"]["status"] == "confirmed"

        bad_service = json.loads(await request_hotel_service.ainvoke({"booking_id": "booking-1", "service_type": "invalid"}))
        assert bad_service["ok"] is False

        ok_service = json.loads(await request_hotel_service.ainvoke({"booking_id": "booking-1", "service_type": "housekeeping"}))
        assert ok_service["ok"] is True and ok_service["data"]["requested"] is True
    finally:
        auth_token.reset(token_handle)


async def test_centralized_mcp_server_exposes_all_hotel_tools():
    mcp = create_mcp_server()
    tools = await mcp.list_tools()
    registered = {t.name for t in tools}
    expected = {t.name for t in HOTEL_TOOLS}
    assert expected.issubset(registered)
