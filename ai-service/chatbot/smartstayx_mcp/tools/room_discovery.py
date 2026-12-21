"""Room discovery, availability, pricing, and comparison MCP tools."""
from hotel_data import HOTEL
from services.backend_client import api_request, err, ok
from smartstayx_mcp.security import (
    rate_limiter,
    sanitize_short_text,
    validate_dates,
    validate_guests,
    validate_limit,
    validate_object_id,
)


def _format_room(room):
    hotel = room.get("hotel") if isinstance(room.get("hotel"), dict) else {}
    return {
        "id": str(room.get("_id") or room.get("id") or ""),
        "hotel_id": str(hotel.get("_id") or room.get("hotel") or ""),
        "hotel_name": hotel.get("name", ""),
        "room_type": room.get("roomType", ""),
        "room_number": room.get("roomNumber", ""),
        "price_per_night": room.get("pricePerNight"),
        "max_guests": room.get("maxGuests"),
        "amenities": room.get("amenities", []),
        "is_available": bool(room.get("isAvailable", True)),
    }


def search_rooms(
    hotel_id: str = "",
    room_type: str = "",
    max_price: float = 0.0,
    guests: int = 1,
    limit: int = 10,
) -> dict:
    """Search available rooms via Express /api/rooms with optional hotel, type, price, and guest filters."""
    if not rate_limiter.check("public", is_mutation=False):
        return err("RATE_LIMITED", "Too many room search requests. Please wait a moment.")

    params = {"limit": validate_limit(limit, minimum=1, maximum=25, default=10)}
    if hotel_id and str(hotel_id).strip():
        try:
            params["hotel"] = validate_object_id(hotel_id, "hotel_id")
        except ValueError as exc:
            return err("VALIDATION_ERROR", str(exc))

    clean_type = sanitize_short_text(room_type, max_len=64)
    if clean_type:
        params["roomType"] = clean_type
    if max_price and float(max_price) > 0:
        params["maxPrice"] = float(max_price)
    if guests and int(guests) > 0:
        try:
            params["guests"] = validate_guests(guests)
        except ValueError as exc:
            return err("VALIDATION_ERROR", str(exc))

    data, api_err = api_request("GET", "/api/rooms", params=params)
    if api_err:
        return api_err

    raw_rooms = data.get("rooms") or data.get("data") or []
    rooms = [_format_room(r) for r in raw_rooms[: params["limit"]]]
    return ok({"rooms": rooms, "count": len(rooms)})


def get_room_details(room_id: str) -> dict:
    """Retrieve details for a specific room via Express /api/rooms/:id."""
    try:
        rid = validate_object_id(room_id, "room_id")
    except ValueError as exc:
        return err("VALIDATION_ERROR", str(exc))

    data, api_err = api_request("GET", f"/api/rooms/{rid}")
    if api_err:
        return api_err

    room = data.get("room") or data.get("data") or data
    return ok(_format_room(room))


def check_availability(room_id: str, check_in_date: str, check_out_date: str) -> dict:
    """Check live room availability via Express /api/bookings/check-availability."""
    try:
        rid = validate_object_id(room_id, "room_id")
        ci, co, nights = validate_dates(check_in_date, check_out_date)
    except ValueError as exc:
        return err("VALIDATION_ERROR", str(exc))

    data, api_err = api_request(
        "POST",
        "/api/bookings/check-availability",
        json_body={"room": rid, "checkInDate": ci, "checkOutDate": co},
    )
    if api_err:
        return api_err
    return ok({
        "room_id": rid,
        "check_in_date": ci,
        "check_out_date": co,
        "nights": nights,
        "is_available": bool(data.get("isAvailable", False)),
    })


def calculate_price(
    room_id: str,
    check_in_date: str,
    check_out_date: str,
    guests: int = 1,
    offer_id: str = "",
) -> dict:
    """Calculate dynamic stay pricing via Express /api/bookings/calculate-price."""
    try:
        rid = validate_object_id(room_id, "room_id")
        ci, co, nights = validate_dates(check_in_date, check_out_date)
        guest_count = validate_guests(guests)
    except ValueError as exc:
        return err("VALIDATION_ERROR", str(exc))

    body = {"roomId": rid, "checkInDate": ci, "checkOutDate": co, "guests": guest_count}
    clean_offer = sanitize_short_text(offer_id, max_len=64)
    if clean_offer:
        body["offerId"] = clean_offer

    data, api_err = api_request("POST", "/api/bookings/calculate-price", json_body=body)
    if api_err:
        return api_err
    pricing = data.get("pricing") if isinstance(data.get("pricing"), dict) else data
    total_price = pricing.get("totalPrice") if pricing.get("totalPrice") is not None else data.get("totalPrice")
    return ok({
        "room_id": rid,
        "nights": nights,
        "guests": guest_count,
        "total_price": total_price,
        "currency": pricing.get("currency") or data.get("currency", HOTEL["currency"]),
        "breakdown": pricing.get("breakdown") or pricing,
    })


def compare_rooms(room_ids: list) -> dict:
    """Compare 2 to 4 rooms side-by-side using live /api/rooms/:id details."""
    if not isinstance(room_ids, list) or len(room_ids) < 2 or len(room_ids) > 4:
        return err("VALIDATION_ERROR", "room_ids must be a list of 2 to 4 room IDs.")

    compared = []
    for raw_id in room_ids:
        try:
            rid = validate_object_id(raw_id, "room_id")
        except ValueError as exc:
            return err("VALIDATION_ERROR", str(exc))
        data, api_err = api_request("GET", f"/api/rooms/{rid}")
        if api_err:
            return api_err
        room = data.get("room") or data.get("data") or data
        compared.append(_format_room(room))

    return ok({"rooms": compared, "count": len(compared)})


def register(registry):
    registry.register_tool(search_rooms, group="room_discovery")
    registry.register_tool(get_room_details, group="room_discovery")
    registry.register_tool(check_availability, group="room_discovery")
    registry.register_tool(calculate_price, group="room_discovery")
    registry.register_tool(compare_rooms, group="room_discovery")
