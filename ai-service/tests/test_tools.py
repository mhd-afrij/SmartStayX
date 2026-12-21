"""Tool behaviour against a mocked Express API. No Gemini key required."""

from __future__ import annotations

import json

import httpx
import pytest

from app.config.settings import Settings
from app.services.backend_client import BackendClient
from app.tools import HOTEL_TOOLS
from app.tools.common import DateRange, tool_error, tool_ok
from app.tools.context import auth_token

TEST_SETTINGS = Settings(gemini_api_key="test-key", backend_api_url="http://backend.test/api")


def _client(handler) -> BackendClient:
    return BackendClient(settings=TEST_SETTINGS, transport=httpx.MockTransport(handler))


def _patch_client(monkeypatch, module, handler) -> None:
    monkeypatch.setattr(module, "get_backend_client", lambda: _client(handler))


def _rooms_payload() -> dict:
    return {
        "success": True,
        "rooms": [
            {
                "_id": "room-1",
                "hotel": {"_id": "hotel-1", "name": "Aoi House", "city": "Kyoto", "currency": "JPY"},
                "hotelName": "Aoi House",
                "hotelCity": "Kyoto",
                "roomType": "Suite",
                "pricePerNight": 300,
                "amenities": ["wifi", "spa", "pool", "gym", "bar", "sauna"],
            }
        ],
    }


def test_tool_definitions_are_explicit_and_read_only():
    names = {tool.name: tool for tool in HOTEL_TOOLS}
    assert set(names) == {
        "search_hotels",
        "get_hotel_details",
        "check_room_availability",
        "calculate_booking_price",
        "get_hotel_policies",
        "search_hotel_knowledge",
        "generate_trip_plan",
        "get_guest_bookings",
        "get_booking_status",
        "request_hotel_service",
    }
    for tool in names.values():
        assert (tool.description or "").strip()
    # Booking and payment must never be exposed to the model.
    assert not (set(names) & {"create_booking", "book_room", "pay", "checkout", "confirm_booking"})


async def test_search_hotels_returns_trimmed_rooms(monkeypatch):
    from app.tools import hotel_search

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("/hotels/search"):
            return httpx.Response(200, json={"success": True, "hotels": [{"_id": "hotel-1", "name": "Aoi House", "city": "Kyoto"}]})
        return httpx.Response(200, json=_rooms_payload())

    _patch_client(monkeypatch, hotel_search, handler)
    result = json.loads(await hotel_search.search_hotels.ainvoke({"city": "Kyoto"}))

    assert result["ok"] is True
    room = result["data"]["rooms"][0]
    assert room["roomId"] == "room-1"
    assert room["pricePerNight"] == 300
    assert room["currency"] == "JPY"
    assert len(room["amenities"]) == 5  # trimmed for the prompt


async def test_search_hotels_reports_backend_outage(monkeypatch):
    from app.tools import hotel_search

    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("refused", request=request)

    _patch_client(monkeypatch, hotel_search, handler)
    result = json.loads(await hotel_search.search_hotels.ainvoke({"city": "Kyoto"}))

    assert result["ok"] is False
    assert "try again" in result["error"].lower()


async def test_search_hotels_requires_a_place(monkeypatch):
    from app.tools import hotel_search

    _patch_client(monkeypatch, hotel_search, lambda r: httpx.Response(500))
    result = json.loads(await hotel_search.search_hotels.ainvoke({}))
    assert result["ok"] is False


async def test_availability_uses_the_booking_engine(monkeypatch):
    from app.tools import availability

    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path.endswith("/bookings/check-availability")
        assert json.loads(request.content)["room"] == "room-1"
        return httpx.Response(200, json={"success": True, "isAvailable": True})

    _patch_client(monkeypatch, availability, handler)
    result = json.loads(
        await availability.check_room_availability.ainvoke(
            {"room_id": "room-1", "check_in": "2026-12-01", "check_out": "2026-12-05"}
        )
    )
    assert result["data"]["isAvailable"] is True


async def test_availability_surfaces_an_unavailable_room(monkeypatch):
    from app.tools import availability

    _patch_client(monkeypatch, availability, lambda r: httpx.Response(200, json={"success": True, "isAvailable": False}))
    result = json.loads(
        await availability.check_room_availability.ainvoke(
            {"room_id": "room-1", "check_in": "2026-12-01", "check_out": "2026-12-05"}
        )
    )
    assert result["data"]["isAvailable"] is False


async def test_pricing_returns_the_verified_total(monkeypatch):
    from app.tools import pricing

    pricing_body = {"nights": 4, "totalPrice": 1200.0, "dynamicPricePerNight": 300.0, "adjustments": []}

    def handler(request: httpx.Request) -> httpx.Response:
        assert json.loads(request.content)["roomId"] == "room-1"
        return httpx.Response(200, json={"success": True, "pricing": pricing_body})

    _patch_client(monkeypatch, pricing, handler)
    result = json.loads(
        await pricing.calculate_booking_price.ainvoke(
            {"room_id": "room-1", "check_in": "2026-12-01", "check_out": "2026-12-05", "guests": 2}
        )
    )
    assert result["data"]["pricing"]["totalPrice"] == 1200.0


async def test_hotel_policies_never_leak_the_owner_id(monkeypatch):
    from app.tools import hotel_policies

    hotel = {
        "success": True,
        "hotel": {
            "_id": "hotel-1",
            "name": "Aoi House",
            "owner": "user_2abcSECRET",
            "contact": "+81 555 0100",
            "operationalSettings": {
                "checkInTime": "15:00",
                "checkOutTime": "11:00",
                "cancellation": {"freeCancellationHours": 48, "penaltyPercent": 10},
            },
        },
    }
    _patch_client(monkeypatch, hotel_policies, lambda r: httpx.Response(200, json=hotel))
    raw = await hotel_policies.get_hotel_policies.ainvoke({"hotel_id": "hotel-1"})
    result = json.loads(raw)

    assert result["data"]["freeCancellationHours"] == 48
    assert "owner" not in raw
    assert "SECRET" not in raw


async def test_trip_plan_requires_a_signed_in_guest(monkeypatch):
    from app.tools import trip_planner

    _patch_client(monkeypatch, trip_planner, lambda r: httpx.Response(500))
    result = json.loads(await trip_planner.generate_trip_plan.ainvoke({"destination": "Kyoto", "days": 3}))
    assert result["ok"] is False
    assert "signed in" in result["error"].lower()


async def test_trip_plan_forwards_the_caller_token(monkeypatch):
    from app.tools import trip_planner

    seen: dict[str, str] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["auth"] = request.headers.get("Authorization", "")
        return httpx.Response(200, json={"success": True, "days": [{"day": 1}], "source": "google"})

    _patch_client(monkeypatch, trip_planner, handler)
    handle = auth_token.set("clerk-token")
    try:
        result = json.loads(await trip_planner.generate_trip_plan.ainvoke({"destination": "Kyoto", "days": 1}))
    finally:
        auth_token.reset(handle)

    assert seen["auth"] == "Bearer clerk-token"
    assert result["data"]["source"] == "google"


def test_dates_must_be_ordered_and_iso():
    with pytest.raises(Exception):
        DateRange(check_in="2026-12-05", check_out="2026-12-01")
    with pytest.raises(Exception):
        DateRange(check_in="01/12/2026", check_out="2026-12-05")
    assert DateRange(check_in="2026-12-01", check_out="2026-12-05").check_in == "2026-12-01"


def test_tool_result_helpers_are_json():
    assert json.loads(tool_ok({"a": 1})) == {"ok": True, "data": {"a": 1}}
    assert json.loads(tool_error("nope")) == {"ok": False, "error": "nope"}
