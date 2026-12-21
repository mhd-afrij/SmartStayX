"""Five MCP resources for SmartStayX facilities, policies, booking, rooms, and concierge."""
import json

from chat_store import get_brand_knowledge
from hotel_data import HOTEL
from services.backend_client import api_request


def resource_facilities() -> str:
    """Standard SmartStayX partner hotel facilities."""
    brand = get_brand_knowledge() or HOTEL
    return json.dumps({"facilities": brand.get("facilities", [])})


def resource_policies() -> str:
    """Standard SmartStayX booking and stay policies."""
    brand = get_brand_knowledge() or HOTEL
    return json.dumps({
        "check_in_time": brand.get("check_in_time"),
        "check_out_time": brand.get("check_out_time"),
        "policies": brand.get("policies", []),
    })


def resource_booking_guidelines() -> str:
    """Mandatory SmartStayX booking safety workflow and confirmation rules."""
    return json.dumps({
        "workflow": [
            "1. Search hotels and rooms using search_hotels and search_rooms.",
            "2. Verify live availability via check_availability.",
            "3. Calculate exact server-side pricing via calculate_price.",
            "4. Present room, dates, guests, payment method, and total price to the guest.",
            "5. Obtain explicit guest confirmation and call prepare_booking_confirmation.",
            "6. Execute create_booking with confirmed=true, confirmation_token, and idempotency_key.",
        ],
        "rules": [
            "Never invent room availability or prices.",
            "Never report booking success before Express backend confirms.",
            "Server-side confirmation_token is single-use and expires in 600 seconds.",
        ],
    })


def resource_room_types() -> str:
    """Available SmartStayX room categories from Express /api/room-categories with safe fallback."""
    data, api_err = api_request("GET", "/api/room-categories", timeout=5.0)
    if not api_err:
        cats = data.get("roomCategories") or data.get("categories") or []
        if cats:
            return json.dumps({"room_types": cats})
    return json.dumps({
        "room_types": [
            {"name": "Standard Room", "description": "Essential comfort for solo or duo stays."},
            {"name": "Deluxe Suite", "description": "Spacious suite with scenic views and workspace."},
            {"name": "Executive Villa", "description": "Private luxury villa with premium amenities."},
        ]
    })


def resource_concierge_guidelines() -> str:
    """SmartStayX AI concierge conduct, privacy, and multilingual guidelines."""
    return json.dumps({
        "principles": [
            "Reply in the guest's language (English, Tamil, Sinhala, or Tanglish).",
            "Never expose Bearer tokens, API keys, or internal stack traces.",
            "Distinguish live tool data from static RAG knowledge and estimated trip budgets.",
            "Escalate unresolved issues via create_support_request or concierge phone.",
        ]
    })


def register_all_resources(registry):
    registry.register_resource("smartstayx://hotel/facilities", resource_facilities, name="hotel_facilities")
    registry.register_resource("smartstayx://hotel/policies", resource_policies, name="hotel_policies")
    registry.register_resource("smartstayx://booking/guidelines", resource_booking_guidelines, name="booking_guidelines")
    registry.register_resource("smartstayx://rooms/types", resource_room_types, name="room_types")
    registry.register_resource("smartstayx://concierge/guidelines", resource_concierge_guidelines, name="concierge_guidelines")
