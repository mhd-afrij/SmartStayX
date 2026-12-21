"""Hotel discovery MCP tools."""
from chat_store import get_brand_knowledge
from hotel_data import HOTEL
from services.backend_client import api_request, err, ok
from smartstayx_mcp.security import (
    log_mcp_audit,
    rate_limiter,
    sanitize_short_text,
    validate_limit,
    validate_object_id,
)
from voice_multilingual import round_coordinates


def search_hotels(
    city: str = "",
    hotel_type: str = "",
    min_rating: float = 0.0,
    limit: int = 10,
) -> dict:
    """Search SmartStayX partner hotels by city/destination, hotel type, and minimum rating."""
    if not rate_limiter.check("public", is_mutation=False):
        return err("RATE_LIMITED", "Too many hotel search requests. Please wait a moment.")

    safe_limit = validate_limit(limit, minimum=1, maximum=25, default=10)
    params = {}
    clean_city = sanitize_short_text(city, max_len=80)
    clean_type = sanitize_short_text(hotel_type, max_len=64)
    if clean_city:
        params["city"] = clean_city
    if clean_type:
        params["hotelType"] = clean_type

    path = "/api/hotels/search" if params else "/api/hotels/all"
    data, api_err = api_request("GET", path, params=params or None)
    if api_err:
        return api_err

    hotels = data.get("hotels") or data.get("data") or []
    results = []
    min_r = float(min_rating or 0)
    for h in hotels:
        rating = float(h.get("rating") or 0)
        if rating < min_r:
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
    log_mcp_audit("search_hotels", status="ok", details={"city": clean_city, "count": len(results)})
    return ok({"hotels": results, "count": len(results)})


def search_hotels_by_location(
    destination: str = "",
    latitude: float = None,
    longitude: float = None,
    limit: int = 10,
) -> dict:
    """Location-aware hotel discovery using manual destination or privacy-rounded coordinates."""
    if not rate_limiter.check("public", is_mutation=False):
        return err("RATE_LIMITED", "Too many location search requests. Please wait a moment.")

    params = {}
    clean_dest = sanitize_short_text(destination, max_len=80)
    if clean_dest:
        params["city"] = clean_dest
    elif latitude is not None and longitude is not None:
        try:
            rlat, rlon = round_coordinates(latitude, longitude)
            params["lat"] = rlat
            params["lng"] = rlon
        except ValueError as exc:
            return err("VALIDATION_ERROR", str(exc))
    else:
        return err("VALIDATION_ERROR", "Provide either a manual destination or latitude/longitude.")

    data, api_err = api_request("GET", "/api/hotels/search", params=params)
    if api_err:
        return api_err

    safe_limit = validate_limit(limit, minimum=1, maximum=25, default=10)
    hotels = (data.get("hotels") or data.get("data") or [])[:safe_limit]
    return ok({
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


def get_hotel_details(hotel_id: str) -> dict:
    """Retrieve public details for a single SmartStayX hotel by its 24-character ID."""
    try:
        hid = validate_object_id(hotel_id, "hotel_id")
    except ValueError as exc:
        return err("VALIDATION_ERROR", str(exc))

    data, api_err = api_request("GET", f"/api/hotels/{hid}")
    if api_err:
        return api_err
    hotel = data.get("hotel") or data.get("data") or data
    return ok({
        "id": str(hotel.get("_id") or hid),
        "name": hotel.get("name", ""),
        "city": hotel.get("city", ""),
        "country": hotel.get("country", ""),
        "address": hotel.get("address", ""),
        "star_rating": hotel.get("starRating", 4),
        "rating": hotel.get("rating", 0),
        "description": hotel.get("description", ""),
        "hotel_types": hotel.get("hotelTypes", []),
        "amenities": hotel.get("amenities") or hotel.get("facilities") or [],
    })


def get_hotel_types() -> dict:
    """List active SmartStayX hotel types via Express /api/hotel-types."""
    data, api_err = api_request("GET", "/api/hotel-types")
    if api_err:
        return api_err
    raw_types = data.get("hotelTypes") or []
    return ok({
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


def get_hotel_facilities(hotel_id: str = "") -> dict:
    """Get facilities for a specific hotel ID or SmartStayX brand-wide facilities."""
    if hotel_id and str(hotel_id).strip():
        try:
            hid = validate_object_id(hotel_id, "hotel_id")
        except ValueError as exc:
            return err("VALIDATION_ERROR", str(exc))
        data, api_err = api_request("GET", f"/api/hotels/{hid}")
        if api_err:
            return api_err
        hotel = data.get("hotel") or data.get("data") or {}
        return ok({"hotel_id": hid, "facilities": hotel.get("amenities") or hotel.get("facilities") or []})

    brand = get_brand_knowledge() or HOTEL
    return ok({"facilities": brand.get("facilities", [])})


def register(registry):
    registry.register_tool(search_hotels, group="hotel_discovery")
    registry.register_tool(search_hotels_by_location, group="hotel_discovery")
    registry.register_tool(get_hotel_details, group="hotel_discovery")
    registry.register_tool(get_hotel_types, group="hotel_discovery")
    registry.register_tool(get_hotel_facilities, group="hotel_discovery")
