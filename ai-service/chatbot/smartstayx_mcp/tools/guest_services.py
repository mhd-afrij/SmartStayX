"""Guest services and hotel policy MCP tools."""
from chat_store import get_brand_knowledge
from hotel_data import HOTEL
from services.backend_client import api_request, err, ok
from smartstayx_mcp.security import (
    enforce_hotel_access,
    log_mcp_audit,
    normalize_service_type,
    rate_limiter,
    resolve_auth_context,
    sanitize_short_text,
    validate_booking_ownership,
    validate_object_id,
)


def _authenticate(auth_token):
    try:
        return resolve_auth_context(auth_token), None
    except PermissionError as exc:
        return None, err("UNAUTHORIZED", str(exc))
    except RuntimeError as exc:
        return None, err("AUTH_SERVICE_UNAVAILABLE", str(exc))


def get_hotel_services(hotel_id: str = "") -> dict:
    """List available hotel services and guest amenities for a hotel or SmartStayX."""
    if hotel_id and str(hotel_id).strip():
        try:
            hid = validate_object_id(hotel_id, "hotel_id")
        except ValueError as exc:
            return err("VALIDATION_ERROR", str(exc))
        data, api_err = api_request("GET", f"/api/hotels/{hid}")
        if api_err:
            return api_err
        hotel = data.get("hotel") or data.get("data") or {}
        return ok({
            "hotel_id": hid,
            "services": hotel.get("services") or hotel.get("amenities") or ["Housekeeping", "Room Service", "Maintenance", "Concierge"],
        })

    return ok({
        "services": ["Housekeeping", "Room Service", "Maintenance", "Concierge", "Airport Transfer"],
        "categories": ["housekeeping", "room_service", "maintenance", "other"],
    })


def create_service_request(
    booking_id: str,
    category: str,
    details: str,
    auth_token: str,
) -> dict:
    """Submit a hotel service request via Express /api/services/request using booking ownership."""
    try:
        bid = validate_object_id(booking_id, "booking_id")
        service_type = normalize_service_type(category)
        clean_details = sanitize_short_text(details, max_len=500, field_name="details", required=True)
    except ValueError as exc:
        return err("VALIDATION_ERROR", str(exc))

    ctx, auth_err = _authenticate(auth_token)
    if auth_err:
        return auth_err

    if not rate_limiter.check(ctx.user_id, is_mutation=True):
        return err("RATE_LIMITED", "Too many service requests. Please wait a minute.")

    # Resolve roomId and hotelId from guest's verified booking (matches Express requestService contract)
    bookings_data, api_err = api_request("GET", "/api/bookings/user", auth_token=auth_token)
    if api_err:
        return api_err

    target_booking = None
    for b in bookings_data.get("bookings") or []:
        if str(b.get("_id") or b.get("id")) == bid:
            target_booking = b
            break
    if not target_booking:
        return err("NOT_FOUND", "Booking not found for the authenticated user.")

    try:
        validate_booking_ownership(target_booking, ctx)
    except PermissionError as exc:
        return err("FORBIDDEN", str(exc))

    room_obj = target_booking.get("room")
    hotel_obj = target_booking.get("hotel")
    room_id = str(room_obj.get("_id") if isinstance(room_obj, dict) else room_obj or "")
    hotel_id = str(hotel_obj.get("_id") if isinstance(hotel_obj, dict) else hotel_obj or "")
    if not room_id or not hotel_id:
        return err("VALIDATION_ERROR", "Booking is missing room or hotel reference.")

    data, api_err = api_request(
        "POST",
        "/api/services/request",
        json_body={
            "serviceType": service_type,
            "requestDetails": clean_details,
            "roomId": room_id,
            "hotelId": hotel_id,
        },
        auth_token=auth_token,
    )
    if api_err:
        return api_err

    log_mcp_audit(
        "create_service_request",
        user_id=ctx.user_id,
        role=ctx.role,
        status="ok",
        details={"booking_id": bid, "service_type": service_type},
    )
    return ok({
        "booking_id": bid,
        "request_id": str(data.get("requestId") or ""),
        "service_type": service_type,
        "status": data.get("status", "requested"),
        "message": data.get("message", "Service request submitted."),
    })


def get_service_request_status(request_id: str, auth_token: str, hotel_id: str = "") -> dict:
    """Check service request status via Express /api/services/history (requires staff/owner hotel access)."""
    try:
        rid = validate_object_id(request_id, "request_id")
    except ValueError as exc:
        return err("VALIDATION_ERROR", str(exc))

    ctx, auth_err = _authenticate(auth_token)
    if auth_err:
        return auth_err

    if hotel_id:
        try:
            hid = validate_object_id(hotel_id, "hotel_id")
            enforce_hotel_access(ctx, hid)
        except ValueError as exc:
            return err("VALIDATION_ERROR", str(exc))
        except PermissionError as exc:
            return err("FORBIDDEN", str(exc))

    data, api_err = api_request("GET", "/api/services/history", auth_token=auth_token)
    if api_err:
        return api_err

    for item in data.get("requests") or data.get("history") or []:
        if str(item.get("_id") or item.get("id")) == rid:
            return ok({
                "request_id": rid,
                "service_type": item.get("serviceType"),
                "status": item.get("status"),
                "details": item.get("requestDetails"),
            })
    return err("NOT_FOUND", "Service request not found.")


def cancel_service_request(request_id: str, auth_token: str, confirmed: bool = False) -> dict:
    """Cancel a service request via Express /api/services/update-status."""
    if confirmed is not True:
        return err("CONFIRMATION_REQUIRED", "Explicit confirmation (confirmed=true) is required to cancel a service request.")

    try:
        rid = validate_object_id(request_id, "request_id")
    except ValueError as exc:
        return err("VALIDATION_ERROR", str(exc))

    ctx, auth_err = _authenticate(auth_token)
    if auth_err:
        return auth_err

    data, api_err = api_request(
        "POST",
        "/api/services/update-status",
        json_body={"requestId": rid, "status": "cancelled"},
        auth_token=auth_token,
    )
    if api_err:
        return api_err

    log_mcp_audit("cancel_service_request", user_id=ctx.user_id, role=ctx.role, status="ok", details={"request_id": rid})
    return ok({"request_id": rid, "status": "cancelled", "message": data.get("message", "Service request cancelled.")})


def get_hotel_policies(hotel_id: str = "") -> dict:
    """Get check-in, check-out, and cancellation policies for a hotel or SmartStayX."""
    brand = get_brand_knowledge() or HOTEL
    if hotel_id and str(hotel_id).strip():
        try:
            hid = validate_object_id(hotel_id, "hotel_id")
        except ValueError as exc:
            return err("VALIDATION_ERROR", str(exc))
        data, api_err = api_request("GET", f"/api/hotels/{hid}")
        if api_err:
            return api_err
        hotel = data.get("hotel") or data.get("data") or {}
        ops = hotel.get("operationalSettings") or {}
        return ok({
            "hotel_id": hid,
            "check_in_time": ops.get("checkInTime", brand.get("check_in_time")),
            "check_out_time": ops.get("checkOutTime", brand.get("check_out_time")),
            "policies": hotel.get("policies") or brand.get("policies", []),
        })

    return ok({
        "check_in_time": brand.get("check_in_time"),
        "check_out_time": brand.get("check_out_time"),
        "policies": brand.get("policies", []),
    })


def register(registry):
    registry.register_tool(get_hotel_services, group="guest_services")
    registry.register_tool(
        create_service_request, group="guest_services", auth_required=True, is_mutation=True, idempotent=False
    )
    registry.register_tool(get_service_request_status, group="guest_services", auth_required=True)
    registry.register_tool(
        cancel_service_request, group="guest_services", auth_required=True, is_mutation=True, idempotent=False
    )
    registry.register_tool(get_hotel_policies, group="guest_services")
