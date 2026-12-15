"""SmartStayX Hotel MCP Server using the official Model Context Protocol Python SDK."""
import json
import logging
import os
import re
import uuid
from datetime import date, datetime

import requests
from dotenv import load_dotenv
try:
    from mcp.server.fastmcp import FastMCP
except ImportError:  # mcp >= 2.0 renamed FastMCP -> MCPServer
    from mcp.server.mcpserver import MCPServer as FastMCP

from chat_store import get_brand_knowledge
from hotel_data import HOTEL
from rag_pipeline import retrieve_knowledge
from voice_multilingual import round_coordinates

load_dotenv()

logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
logger = logging.getLogger("smartstayx.mcp_server")

EXPRESS_API_BASE_URL = os.getenv("EXPRESS_API_BASE_URL", "http://127.0.0.1:3000").rstrip("/")
EXPRESS_API_TIMEOUT = float(os.getenv("EXPRESS_API_TIMEOUT", "10"))

_OBJECT_ID_RE = re.compile(r"^[0-9a-fA-F]{24}$")
_SERVICE_CATEGORIES = {"room_service", "housekeeping", "maintenance", "other"}
_PAYMENT_METHODS = {"Stripe", "Pay At Hotel"}

# In-process idempotency cache for duplicate booking calls with same key
_IDEMPOTENCY_CACHE = {}

mcp = FastMCP("SmartStayX-Hotel-MCP")


def _err(code, message, details=None):
    payload = {"ok": False, "error": {"code": code, "message": message}}
    if details:
        payload["error"]["details"] = details
    return payload


def _ok(data):
    return {"ok": True, "data": data}


def _validate_object_id(value, field_name):
    cleaned = str(value or "").strip()
    if not _OBJECT_ID_RE.match(cleaned):
        raise ValueError(f"Invalid {field_name}: must be a 24-character hex ID.")
    return cleaned


def _validate_dates(check_in_date, check_out_date):
    try:
        ci = date.fromisoformat(str(check_in_date or "").strip())
        co = date.fromisoformat(str(check_out_date or "").strip())
    except ValueError as exc:
        raise ValueError("Invalid date format. Use YYYY-MM-DD.") from exc
    if co <= ci:
        raise ValueError("check_out_date must be after check_in_date.")
    if ci < date.today():
        raise ValueError("check_in_date cannot be in the past.")
    return ci.isoformat(), co.isoformat(), (co - ci).days


def _validate_token(auth_token):
    token = str(auth_token or "").strip()
    if not token or len(token) < 10:
        raise PermissionError("Authentication required: valid Bearer token missing.")
    return token


def _api_request(method, path, *, params=None, json_body=None, auth_token=None, headers=None):
    """Call Express backend API with timeout, sanitized headers, and safe error mapping."""
    url = f"{EXPRESS_API_BASE_URL}{path}"
    req_headers = {"Accept": "application/json"}
    if headers:
        req_headers.update(headers)
    if auth_token:
        req_headers["Authorization"] = f"Bearer {auth_token}"

    try:
        resp = requests.request(
            method=method,
            url=url,
            params=params,
            json=json_body,
            headers=req_headers,
            timeout=EXPRESS_API_TIMEOUT,
        )
    except requests.Timeout:
        logger.warning("Express API timeout on %s %s", method, path)
        return None, _err("API_TIMEOUT", "Booking service timed out. Please try again.")
    except requests.RequestException as exc:
        logger.warning("Express API connection error on %s %s: %s", method, path, type(exc).__name__)
        return None, _err("API_UNAVAILABLE", "Booking service is currently unavailable.")

    try:
        data = resp.json()
    except ValueError:
        data = {}

    if resp.status_code in (401, 403):
        return None, _err("UNAUTHORIZED", data.get("message") or "Authentication or authorization failed.")
    if resp.status_code == 404:
        return None, _err("NOT_FOUND", data.get("message") or "Requested resource was not found.")
    if resp.status_code >= 400:
        return None, _err("BACKEND_ERROR", data.get("message") or f"Request rejected (HTTP {resp.status_code}).")
    return data, None


# ---------------------------------------------------------------------------
# MCP Resources & Prompts (Step 1)
# ---------------------------------------------------------------------------

@mcp.resource("smartstayx://hotel/facilities")
def resource_facilities() -> str:
    """Standard SmartStayX partner hotel facilities."""
    brand = get_brand_knowledge() or HOTEL
    return json.dumps({"facilities": brand.get("facilities", [])})


@mcp.resource("smartstayx://hotel/policies")
def resource_policies() -> str:
    """Standard SmartStayX booking and stay policies."""
    brand = get_brand_knowledge() or HOTEL
    return json.dumps({"policies": brand.get("policies", [])})


@mcp.prompt()
def concierge_booking_prompt(hotel_name: str, check_in_date: str, check_out_date: str) -> str:
    """Guided prompt enforcing availability check, price calculation, and explicit confirmation."""
    return (
        f"Assist the guest with booking {hotel_name} from {check_in_date} to {check_out_date}. "
        "Always call check_availability and calculate_price first, repeat the full summary, "
        "and obtain explicit guest confirmation (confirmed=true) before calling create_booking."
    )


# ---------------------------------------------------------------------------
# Step 2: Hotel MCP Tools (7 tools)
# ---------------------------------------------------------------------------

@mcp.tool()
def search_hotels(
    city: str = "",
    hotel_type: str = "",
    min_rating: float = 0.0,
    limit: int = 10,
) -> dict:
    """Search SmartStayX partner hotels by city/destination, hotel type, and minimum rating."""
    safe_limit = max(1, min(int(limit), 25))
    params = {}
    if city and city.strip():
        params["city"] = city.strip()[:80]
    if hotel_type and hotel_type.strip():
        params["hotelType"] = hotel_type.strip()[:64]

    path = "/api/hotels/search" if params else "/api/hotels/all"
    data, err = _api_request("GET", path, params=params or None)
    if err:
        return err

    hotels = data.get("hotels") or data.get("data") or []
    results = []
    for h in hotels:
        rating = float(h.get("rating") or 0)
        if rating < float(min_rating or 0):
            continue
        results.append({
            "id": str(h.get("_id") or h.get("id") or ""),
            "name": h.get("name", ""),
            "city": h.get("city", ""),
            "country": h.get("country", ""),
            "star_rating": h.get("starRating", 4),
            "rating": rating,
            "hotel_types": h.get("hotelTypes", []),
        })
        if len(results) >= safe_limit:
            break
    return _ok({"hotels": results, "count": len(results)})


@mcp.tool()
def get_hotel_details(hotel_id: str) -> dict:
    """Retrieve public details for a single SmartStayX hotel by its 24-character ID."""
    try:
        hid = _validate_object_id(hotel_id, "hotel_id")
    except ValueError as exc:
        return _err("VALIDATION_ERROR", str(exc))

    data, err = _api_request("GET", f"/api/hotels/{hid}")
    if err:
        return err
    hotel = data.get("hotel") or data.get("data") or data
    return _ok({
        "id": str(hotel.get("_id") or hid),
        "name": hotel.get("name", ""),
        "city": hotel.get("city", ""),
        "country": hotel.get("country", ""),
        "address": hotel.get("address", ""),
        "star_rating": hotel.get("starRating", 4),
        "rating": hotel.get("rating", 0),
        "description": hotel.get("description", ""),
        "hotel_types": hotel.get("hotelTypes", []),
    })


@mcp.tool()
def check_availability(room_id: str, check_in_date: str, check_out_date: str) -> dict:
    """Check live room availability via Express /api/bookings/check-availability."""
    try:
        rid = _validate_object_id(room_id, "room_id")
        ci, co, nights = _validate_dates(check_in_date, check_out_date)
    except ValueError as exc:
        return _err("VALIDATION_ERROR", str(exc))

    data, err = _api_request(
        "POST",
        "/api/bookings/check-availability",
        json_body={"room": rid, "checkInDate": ci, "checkOutDate": co},
    )
    if err:
        return err
    return _ok({
        "room_id": rid,
        "check_in_date": ci,
        "check_out_date": co,
        "nights": nights,
        "is_available": bool(data.get("isAvailable", False)),
    })


@mcp.tool()
def calculate_price(
    room_id: str,
    check_in_date: str,
    check_out_date: str,
    guests: int = 1,
    offer_id: str = "",
) -> dict:
    """Calculate dynamic stay pricing via Express /api/bookings/calculate-price."""
    try:
        rid = _validate_object_id(room_id, "room_id")
        ci, co, nights = _validate_dates(check_in_date, check_out_date)
        guest_count = int(guests)
        if guest_count < 1 or guest_count > 20:
            raise ValueError("guests must be between 1 and 20.")
    except ValueError as exc:
        return _err("VALIDATION_ERROR", str(exc))

    body = {"roomId": rid, "checkInDate": ci, "checkOutDate": co, "guests": guest_count}
    if offer_id and offer_id.strip():
        body["offerId"] = offer_id.strip()[:64]

    data, err = _api_request("POST", "/api/bookings/calculate-price", json_body=body)
    if err:
        return err
    return _ok({
        "room_id": rid,
        "nights": nights,
        "guests": guest_count,
        "total_price": data.get("totalPrice"),
        "currency": data.get("currency", HOTEL["currency"]),
        "breakdown": data.get("breakdown") or data,
    })


@mcp.tool()
def get_hotel_facilities(hotel_id: str = "") -> dict:
    """Get facilities for a specific hotel ID or SmartStayX brand-wide facilities."""
    if hotel_id and hotel_id.strip():
        try:
            hid = _validate_object_id(hotel_id, "hotel_id")
        except ValueError as exc:
            return _err("VALIDATION_ERROR", str(exc))
        data, err = _api_request("GET", f"/api/hotels/{hid}")
        if err:
            return err
        hotel = data.get("hotel") or data.get("data") or {}
        return _ok({"hotel_id": hid, "facilities": hotel.get("amenities") or hotel.get("facilities") or []})

    brand = get_brand_knowledge() or HOTEL
    return _ok({"facilities": brand.get("facilities", [])})


@mcp.tool()
def get_hotel_policies(hotel_id: str = "") -> dict:
    """Get check-in, check-out, and cancellation policies for a hotel or SmartStayX."""
    brand = get_brand_knowledge() or HOTEL
    if hotel_id and hotel_id.strip():
        try:
            hid = _validate_object_id(hotel_id, "hotel_id")
        except ValueError as exc:
            return _err("VALIDATION_ERROR", str(exc))
        data, err = _api_request("GET", f"/api/hotels/{hid}")
        if err:
            return err
        hotel = data.get("hotel") or data.get("data") or {}
        ops = hotel.get("operationalSettings") or {}
        return _ok({
            "hotel_id": hid,
            "check_in_time": ops.get("checkInTime", brand.get("check_in_time")),
            "check_out_time": ops.get("checkOutTime", brand.get("check_out_time")),
            "policies": hotel.get("policies") or brand.get("policies", []),
        })

    return _ok({
        "check_in_time": brand.get("check_in_time"),
        "check_out_time": brand.get("check_out_time"),
        "policies": brand.get("policies", []),
    })


@mcp.tool()
def get_hotel_types() -> dict:
    """List active SmartStayX hotel types via Express /api/hotel-types."""
    data, err = _api_request("GET", "/api/hotel-types")
    if err:
        return err
    raw_types = data.get("hotelTypes") or []
    return _ok({
        "hotel_types": [
            {
                "name": t.get("name", ""),
                "slug": t.get("slug", ""),
                "code": t.get("code", ""),
                "hotel_count": t.get("hotelCount", 0),
            }
            for t in raw_types
        ]
    })


# ---------------------------------------------------------------------------
# Step 3 & Step 5: Booking MCP Tools (4 tools, Express API + Safety)
# ---------------------------------------------------------------------------

@mcp.tool()
def get_booking_status(booking_id: str, auth_token: str) -> dict:
    """Get booking status for an authenticated user's own booking."""
    try:
        bid = _validate_object_id(booking_id, "booking_id")
        token = _validate_token(auth_token)
    except (ValueError, PermissionError) as exc:
        return _err("AUTH_OR_VALIDATION_ERROR", str(exc))

    data, err = _api_request("GET", "/api/bookings/user", auth_token=token)
    if err:
        return err

    bookings = data.get("bookings") or []
    for b in bookings:
        if str(b.get("_id") or b.get("id")) == bid:
            return _ok({
                "booking_id": bid,
                "status": b.get("status"),
                "is_paid": bool(b.get("isPaid", False)),
                "check_in_date": b.get("checkInDate"),
                "check_out_date": b.get("checkOutDate"),
                "total_price": b.get("totalPrice"),
            })
    return _err("NOT_FOUND", "Booking not found for the authenticated user.")


@mcp.tool()
def create_booking(
    room_id: str,
    check_in_date: str,
    check_out_date: str,
    guests: int,
    auth_token: str,
    confirmed: bool = False,
    idempotency_key: str = "",
    guest_display_name: str = "",
    guest_phone: str = "",
    special_requests: str = "",
    payment_method: str = "Pay At Hotel",
) -> dict:
    """Create a booking via Express /api/bookings/book with full safety checks."""
    if confirmed is not True:
        return _err(
            "CONFIRMATION_REQUIRED",
            "Explicit customer confirmation (confirmed=true) is required before creating a booking.",
        )

    try:
        token = _validate_token(auth_token)
        rid = _validate_object_id(room_id, "room_id")
        ci, co, _ = _validate_dates(check_in_date, check_out_date)
        guest_count = int(guests)
        if guest_count < 1 or guest_count > 20:
            raise ValueError("guests must be between 1 and 20.")
        if payment_method not in _PAYMENT_METHODS:
            raise ValueError("payment_method must be 'Pay At Hotel' or 'Stripe'.")
    except PermissionError as exc:
        return _err("UNAUTHORIZED", str(exc))
    except ValueError as exc:
        return _err("VALIDATION_ERROR", str(exc))

    idem_key = (idempotency_key or "").strip()[:64] or str(uuid.uuid4())
    if idem_key in _IDEMPOTENCY_CACHE:
        return _ok(_IDEMPOTENCY_CACHE[idem_key])

    # Safety 1: Recheck live availability
    avail_data, err = _api_request(
        "POST",
        "/api/bookings/check-availability",
        json_body={"room": rid, "checkInDate": ci, "checkOutDate": co},
    )
    if err:
        return err
    if not avail_data.get("isAvailable"):
        return _err("UNAVAILABLE", "Selected room is not available for those dates.")

    # Safety 2: Recalculate final price server-side
    price_data, err = _api_request(
        "POST",
        "/api/bookings/calculate-price",
        json_body={"roomId": rid, "checkInDate": ci, "checkOutDate": co, "guests": guest_count},
    )
    if err:
        return err

    # Safety 3: Create booking via Express backend (which verifies Clerk user & ownership)
    payload = {
        "room": rid,
        "checkInDate": ci,
        "checkOutDate": co,
        "guests": guest_count,
        "paymentMethod": payment_method,
    }
    if guest_display_name.strip():
        payload["guestDisplayName"] = guest_display_name.strip()[:100]
    if guest_phone.strip():
        payload["guestPhone"] = guest_phone.strip()[:30]
    if special_requests.strip():
        payload["specialRequests"] = special_requests.strip()[:500]

    data, err = _api_request(
        "POST",
        "/api/bookings/book",
        json_body=payload,
        auth_token=token,
        headers={"Idempotency-Key": idem_key},
    )
    if err:
        return err

    booking = data.get("booking") or {}
    result = {
        "booking_id": str(booking.get("_id") or booking.get("id") or ""),
        "status": booking.get("status", "pending"),
        "recalculated_total_price": price_data.get("totalPrice"),
        "idempotency_key": idem_key,
        "message": data.get("message", "Booking created"),
    }
    _IDEMPOTENCY_CACHE[idem_key] = result
    return _ok(result)


@mcp.tool()
def get_guest_booking_history(auth_token: str, limit: int = 10) -> dict:
    """Retrieve authenticated guest's booking history via Express /api/bookings/user."""
    try:
        token = _validate_token(auth_token)
    except PermissionError as exc:
        return _err("UNAUTHORIZED", str(exc))

    safe_limit = max(1, min(int(limit), 50))
    data, err = _api_request("GET", "/api/bookings/user", auth_token=token)
    if err:
        return err

    bookings = (data.get("bookings") or [])[:safe_limit]
    return _ok({
        "bookings": [
            {
                "booking_id": str(b.get("_id") or b.get("id") or ""),
                "status": b.get("status"),
                "check_in_date": b.get("checkInDate"),
                "check_out_date": b.get("checkOutDate"),
                "total_price": b.get("totalPrice"),
            }
            for b in bookings
        ]
    })


@mcp.tool()
def create_service_request(
    booking_id: str,
    category: str,
    details: str,
    auth_token: str,
) -> dict:
    """Submit a hotel service request via Express /api/services/request."""
    try:
        token = _validate_token(auth_token)
        bid = _validate_object_id(booking_id, "booking_id")
        cat = str(category or "").strip().lower()
        if cat not in _SERVICE_CATEGORIES:
            raise ValueError(f"category must be one of {sorted(_SERVICE_CATEGORIES)}.")
        clean_details = str(details or "").strip()[:500]
        if not clean_details:
            raise ValueError("details cannot be empty.")
    except PermissionError as exc:
        return _err("UNAUTHORIZED", str(exc))
    except ValueError as exc:
        return _err("VALIDATION_ERROR", str(exc))

    data, err = _api_request(
        "POST",
        "/api/services/request",
        json_body={"bookingId": bid, "category": cat, "details": clean_details},
        auth_token=token,
    )
    if err:
        return err
    return _ok({
        "booking_id": bid,
        "status": data.get("status", "requested"),
        "message": data.get("message", "Service request submitted."),
    })


@mcp.tool()
def plan_trip(
    destination: str,
    check_in_date: str,
    check_out_date: str,
    budget: float = 0.0,
    travelers: int = 2,
    interests: str = "",
    hotel_preference: str = "",
) -> dict:
    """Create a grounded trip plan with hotels, local attractions, itinerary, and clearly labeled estimated costs."""
    dest = str(destination or "").strip()[:80]
    if not dest:
        return _err("VALIDATION_ERROR", "destination is required.")
    try:
        ci, co, nights = _validate_dates(check_in_date, check_out_date)
        pax = int(travelers)
        if pax < 1 or pax > 20:
            raise ValueError("travelers must be between 1 and 20.")
    except ValueError as exc:
        return _err("VALIDATION_ERROR", str(exc))

    hotels_res = search_hotels(city=dest, hotel_type=hotel_preference, limit=5)
    hotels = hotels_res.get("data", {}).get("hotels", []) if hotels_res.get("ok") else []

    attractions = retrieve_knowledge(
        f"{dest} {interests}".strip(),
        category="local_attraction",
        top_k=4,
        min_score=0.10,
    )

    itinerary = []
    for day in range(1, min(nights, 7) + 1):
        spot = attractions[(day - 1) % len(attractions)]["title"] if attractions else f"Explore {dest}"
        itinerary.append({
            "day": day,
            "plan": f"Day {day} in {dest}: Check-in/stay focus & visit {spot}.",
        })

    estimated_nightly = 180.0
    if budget and float(budget) > 0 and nights > 0:
        estimated_nightly = round(float(budget) / nights, 2)
    estimated_total = round(estimated_nightly * nights, 2)

    return _ok({
        "destination": dest,
        "check_in_date": ci,
        "check_out_date": co,
        "nights": nights,
        "travelers": pax,
        "hotel_options": hotels,
        "local_attractions": [{"title": a["title"], "info": a["content"], "source": a["source"]} for a in attractions],
        "suggested_itinerary": itinerary,
        "estimated_cost": {
            "currency": HOTEL["currency"],
            "estimated_total": estimated_total,
            "is_estimated": True,
            "label": "Estimated travel/stay cost only — confirm live room rates with calculate_price before booking.",
        },
    })


@mcp.tool()
def search_hotels_by_location(
    destination: str = "",
    latitude: float = None,
    longitude: float = None,
    limit: int = 10,
) -> dict:
    """Location-aware hotel discovery using manual destination or privacy-rounded coordinates."""
    params = {}
    if destination and destination.strip():
        params["city"] = destination.strip()[:80]
    elif latitude is not None and longitude is not None:
        try:
            rlat, rlon = round_coordinates(latitude, longitude)
            params["lat"] = rlat
            params["lng"] = rlon
        except ValueError as exc:
            return _err("VALIDATION_ERROR", str(exc))
    else:
        return _err("VALIDATION_ERROR", "Provide either a manual destination or latitude/longitude.")

    data, err = _api_request("GET", "/api/hotels/search", params=params)
    if err:
        return err
    hotels = (data.get("hotels") or data.get("data") or [])[: max(1, min(int(limit), 25))]
    return _ok({
        "hotels": [
            {
                "id": str(h.get("_id") or h.get("id") or ""),
                "name": h.get("name", ""),
                "city": h.get("city", ""),
                "country": h.get("country", ""),
                "rating": h.get("rating", 0),
            }
            for h in hotels
        ],
        "location_privacy": "Coordinates rounded to ~1.1 km precision" if "lat" in params else "Manual destination",
    })


if __name__ == "__main__":
    mcp.run(transport="stdio")
