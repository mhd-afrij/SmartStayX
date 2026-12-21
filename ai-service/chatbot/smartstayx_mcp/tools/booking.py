"""Booking management MCP tools with server-side confirmation, ownership, and idempotency."""
import uuid

from hotel_data import HOTEL
from services.backend_client import api_request, err, ok
from smartstayx_mcp.security import (
    confirmation_manager,
    idempotency_store,
    log_mcp_audit,
    rate_limiter,
    resolve_auth_context,
    sanitize_short_text,
    validate_booking_ownership,
    validate_dates,
    validate_guests,
    validate_limit,
    validate_object_id,
    validate_payment_method,
)


def _authenticate(auth_token):
    try:
        return resolve_auth_context(auth_token), None
    except PermissionError as exc:
        return None, err("UNAUTHORIZED", str(exc))
    except RuntimeError as exc:
        return None, err("AUTH_SERVICE_UNAVAILABLE", str(exc))


def _find_user_booking(booking_id, auth_token, ctx):
    data, api_err = api_request("GET", "/api/bookings/user", auth_token=auth_token)
    if api_err:
        return None, api_err
    for b in data.get("bookings") or []:
        if str(b.get("_id") or b.get("id")) == booking_id:
            try:
                validate_booking_ownership(b, ctx)
            except PermissionError as exc:
                return None, err("FORBIDDEN", str(exc))
            return b, None
    return None, err("NOT_FOUND", "Booking not found for the authenticated user.")


def get_booking_status(booking_id: str, auth_token: str) -> dict:
    """Get booking status for an authenticated user's own booking."""
    try:
        bid = validate_object_id(booking_id, "booking_id")
    except ValueError as exc:
        return err("VALIDATION_ERROR", str(exc))

    ctx, auth_err = _authenticate(auth_token)
    if auth_err:
        return auth_err

    b, find_err = _find_user_booking(bid, auth_token, ctx)
    if find_err:
        return find_err

    return ok({
        "booking_id": bid,
        "status": b.get("status"),
        "is_paid": bool(b.get("isPaid", False)),
        "check_in_date": b.get("checkInDate"),
        "check_out_date": b.get("checkOutDate"),
        "total_price": b.get("totalPrice"),
    })


def get_booking_details(booking_id: str, auth_token: str) -> dict:
    """Get full booking details for an authenticated user's own booking."""
    try:
        bid = validate_object_id(booking_id, "booking_id")
    except ValueError as exc:
        return err("VALIDATION_ERROR", str(exc))

    ctx, auth_err = _authenticate(auth_token)
    if auth_err:
        return auth_err

    b, find_err = _find_user_booking(bid, auth_token, ctx)
    if find_err:
        return find_err

    hotel = b.get("hotel") if isinstance(b.get("hotel"), dict) else {}
    room = b.get("room") if isinstance(b.get("room"), dict) else {}
    return ok({
        "booking_id": bid,
        "status": b.get("status"),
        "is_paid": bool(b.get("isPaid", False)),
        "payment_method": b.get("paymentMethod", ""),
        "check_in_date": b.get("checkInDate"),
        "check_out_date": b.get("checkOutDate"),
        "guests": b.get("guests"),
        "total_price": b.get("totalPrice"),
        "hotel_id": str(hotel.get("_id") or b.get("hotel") or ""),
        "hotel_name": hotel.get("name", ""),
        "room_id": str(room.get("_id") or b.get("room") or ""),
        "room_type": room.get("roomType", ""),
        "special_requests": b.get("specialRequests", ""),
    })


def get_guest_booking_history(auth_token: str, limit: int = 10) -> dict:
    """Retrieve authenticated guest's booking history via Express /api/bookings/user."""
    ctx, auth_err = _authenticate(auth_token)
    if auth_err:
        return auth_err

    safe_limit = validate_limit(limit, minimum=1, maximum=50, default=10)
    data, api_err = api_request("GET", "/api/bookings/user", auth_token=auth_token)
    if api_err:
        return api_err

    bookings = (data.get("bookings") or [])[:safe_limit]
    log_mcp_audit("get_guest_booking_history", user_id=ctx.user_id, role=ctx.role, status="ok")
    return ok({
        "bookings": [
            {
                "booking_id": str(b.get("_id") or b.get("id") or ""),
                "status": b.get("status"),
                "is_paid": bool(b.get("isPaid", False)),
                "check_in_date": b.get("checkInDate"),
                "check_out_date": b.get("checkOutDate"),
                "total_price": b.get("totalPrice"),
            }
            for b in bookings
        ]
    })


def prepare_booking_confirmation(
    room_id: str,
    check_in_date: str,
    check_out_date: str,
    guests: int,
    auth_token: str,
    payment_method: str = "Pay At Hotel",
) -> dict:
    """Verify availability & price, then issue a server-side confirmation_token for the guest."""
    ctx, auth_err = _authenticate(auth_token)
    if auth_err:
        return auth_err

    try:
        rid = validate_object_id(room_id, "room_id")
        ci, co, nights = validate_dates(check_in_date, check_out_date)
        guest_count = validate_guests(guests)
        pm = validate_payment_method(payment_method)
    except ValueError as exc:
        return err("VALIDATION_ERROR", str(exc))

    avail_data, api_err = api_request(
        "POST",
        "/api/bookings/check-availability",
        json_body={"room": rid, "checkInDate": ci, "checkOutDate": co},
    )
    if api_err:
        return api_err
    if not avail_data.get("isAvailable"):
        return err("UNAVAILABLE", "Selected room is not available for those dates.")

    price_data, api_err = api_request(
        "POST",
        "/api/bookings/calculate-price",
        json_body={"roomId": rid, "checkInDate": ci, "checkOutDate": co, "guests": guest_count},
    )
    if api_err:
        return api_err

    pricing = price_data.get("pricing") if isinstance(price_data.get("pricing"), dict) else price_data
    total_price = float(pricing.get("totalPrice") or price_data.get("totalPrice") or 0)
    token, ttl = confirmation_manager.issue(
        user_id=ctx.user_id,
        room_id=rid,
        check_in_date=ci,
        check_out_date=co,
        guests=guest_count,
        total_price=total_price,
        payment_method=pm,
    )
    log_mcp_audit(
        "prepare_booking_confirmation",
        user_id=ctx.user_id,
        role=ctx.role,
        status="ok",
        details={"room_id": rid, "nights": nights, "total_price": total_price},
    )
    return ok({
        "confirmation_token": token,
        "expires_in_seconds": ttl,
        "room_id": rid,
        "check_in_date": ci,
        "check_out_date": co,
        "nights": nights,
        "guests": guest_count,
        "payment_method": pm,
        "total_price": total_price,
        "currency": pricing.get("currency") or price_data.get("currency", HOTEL["currency"]),
    })


def create_booking(
    room_id: str,
    check_in_date: str,
    check_out_date: str,
    guests: int,
    auth_token: str,
    confirmed: bool = False,
    confirmation_token: str = "",
    idempotency_key: str = "",
    guest_display_name: str = "",
    guest_phone: str = "",
    special_requests: str = "",
    payment_method: str = "Pay At Hotel",
) -> dict:
    """Create a booking via Express /api/bookings/book with server-side confirmation & idempotency."""
    if confirmed is not True:
        return err(
            "CONFIRMATION_REQUIRED",
            "Explicit customer confirmation (confirmed=true) and a server-side confirmation_token are required.",
        )

    ctx, auth_err = _authenticate(auth_token)
    if auth_err:
        return auth_err

    if not rate_limiter.check(ctx.user_id, is_mutation=True):
        return err("RATE_LIMITED", "Too many booking requests. Please wait a minute.")

    try:
        rid = validate_object_id(room_id, "room_id")
        ci, co, _ = validate_dates(check_in_date, check_out_date)
        guest_count = validate_guests(guests)
        pm = validate_payment_method(payment_method)
    except ValueError as exc:
        return err("VALIDATION_ERROR", str(exc))

    idem_key = sanitize_short_text(idempotency_key, max_len=64) or str(uuid.uuid4())
    with idempotency_store.key_lock(user_id=ctx.user_id, action="create_booking", key=idem_key):
        cached = idempotency_store.get(user_id=ctx.user_id, action="create_booking", key=idem_key)
        if cached is not None:
            return ok(cached)

        # Recheck availability & price before validating confirmation token
        avail_data, api_err = api_request(
            "POST",
            "/api/bookings/check-availability",
            json_body={"room": rid, "checkInDate": ci, "checkOutDate": co},
        )
        if api_err:
            return api_err
        if not avail_data.get("isAvailable"):
            return err("UNAVAILABLE", "Selected room is not available for those dates.")

        price_data, api_err = api_request(
            "POST",
            "/api/bookings/calculate-price",
            json_body={"roomId": rid, "checkInDate": ci, "checkOutDate": co, "guests": guest_count},
        )
        if api_err:
            return api_err

        pricing = price_data.get("pricing") if isinstance(price_data.get("pricing"), dict) else price_data
        total_price = float(pricing.get("totalPrice") or price_data.get("totalPrice") or 0)
        try:
            confirmation_manager.verify_and_consume(
                confirmation_token,
                user_id=ctx.user_id,
                room_id=rid,
                check_in_date=ci,
                check_out_date=co,
                guests=guest_count,
                total_price=total_price,
                payment_method=pm,
            )
        except PermissionError as exc:
            log_mcp_audit("create_booking", user_id=ctx.user_id, role=ctx.role, status="rejected_confirmation")
            return err("CONFIRMATION_REQUIRED", str(exc))
        except ValueError as exc:
            return err("CONFIRMATION_MISMATCH", str(exc))

        payload = {
            "room": rid,
            "checkInDate": ci,
            "checkOutDate": co,
            "guests": guest_count,
            "paymentMethod": pm,
        }
        clean_name = sanitize_short_text(guest_display_name, max_len=100)
        clean_phone = sanitize_short_text(guest_phone, max_len=30)
        clean_req = sanitize_short_text(special_requests, max_len=500)
        if clean_name:
            payload["guestDisplayName"] = clean_name
        if clean_phone:
            payload["guestPhone"] = clean_phone
        if clean_req:
            payload["specialRequests"] = clean_req

        data, api_err = api_request(
            "POST",
            "/api/bookings/book",
            json_body=payload,
            auth_token=auth_token,
            headers={"Idempotency-Key": idem_key},
        )
        if api_err:
            log_mcp_audit("create_booking", user_id=ctx.user_id, role=ctx.role, status="backend_error")
            return api_err

        booking = data.get("booking") or {}
        result = {
            "booking_id": str(booking.get("_id") or booking.get("id") or ""),
            "status": booking.get("status", "pending"),
            "recalculated_total_price": total_price,
            "idempotency_key": idem_key,
            "message": data.get("message", "Booking created"),
        }
        idempotency_store.set(user_id=ctx.user_id, action="create_booking", key=idem_key, result=result)
        log_mcp_audit(
            "create_booking",
            user_id=ctx.user_id,
            role=ctx.role,
            status="ok",
            details={"booking_id": result["booking_id"], "room_id": rid},
        )
        return ok(result)


def cancel_booking(booking_id: str, auth_token: str, confirmed: bool = False) -> dict:
    """Cancel an authenticated guest's own booking via Express /api/bookings/cancel."""
    if confirmed is not True:
        return err("CONFIRMATION_REQUIRED", "Explicit confirmation (confirmed=true) is required to cancel a booking.")

    try:
        bid = validate_object_id(booking_id, "booking_id")
    except ValueError as exc:
        return err("VALIDATION_ERROR", str(exc))

    ctx, auth_err = _authenticate(auth_token)
    if auth_err:
        return auth_err

    _, find_err = _find_user_booking(bid, auth_token, ctx)
    if find_err:
        return find_err

    data, api_err = api_request("POST", "/api/bookings/cancel", json_body={"bookingId": bid}, auth_token=auth_token)
    if api_err:
        return api_err

    log_mcp_audit("cancel_booking", user_id=ctx.user_id, role=ctx.role, status="ok", details={"booking_id": bid})
    return ok({
        "booking_id": bid,
        "status": (data.get("booking") or {}).get("status", "cancelled"),
        "message": data.get("message", "Booking cancelled."),
    })


def modify_booking(
    booking_id: str,
    auth_token: str,
    check_in_date: str = "",
    check_out_date: str = "",
    guests: int = 0,
    confirmed: bool = False,
) -> dict:
    """Modify dates or guest count of an existing booking via Express /api/bookings/modify."""
    if confirmed is not True:
        return err("CONFIRMATION_REQUIRED", "Explicit confirmation (confirmed=true) is required to modify a booking.")

    try:
        bid = validate_object_id(booking_id, "booking_id")
    except ValueError as exc:
        return err("VALIDATION_ERROR", str(exc))

    ctx, auth_err = _authenticate(auth_token)
    if auth_err:
        return auth_err

    _, find_err = _find_user_booking(bid, auth_token, ctx)
    if find_err:
        return find_err

    payload = {"bookingId": bid}
    if check_in_date and check_out_date:
        try:
            ci, co, _ = validate_dates(check_in_date, check_out_date)
        except ValueError as exc:
            return err("VALIDATION_ERROR", str(exc))
        payload["checkInDate"] = ci
        payload["checkOutDate"] = co
    if guests and int(guests) > 0:
        try:
            payload["guests"] = validate_guests(guests)
        except ValueError as exc:
            return err("VALIDATION_ERROR", str(exc))

    if len(payload) == 1:
        return err("VALIDATION_ERROR", "Provide updated check_in_date/check_out_date or guests.")

    data, api_err = api_request("POST", "/api/bookings/modify", json_body=payload, auth_token=auth_token)
    if api_err:
        return api_err

    log_mcp_audit("modify_booking", user_id=ctx.user_id, role=ctx.role, status="ok", details={"booking_id": bid})
    booking = data.get("booking") or {}
    return ok({
        "booking_id": bid,
        "status": booking.get("status", "modified"),
        "total_price": booking.get("totalPrice"),
        "message": data.get("message", "Booking updated."),
    })


def register(registry):
    registry.register_tool(get_booking_status, group="booking_management", auth_required=True)
    registry.register_tool(get_booking_details, group="booking_management", auth_required=True)
    registry.register_tool(get_guest_booking_history, group="booking_management", auth_required=True)
    registry.register_tool(prepare_booking_confirmation, group="booking_management", auth_required=True)
    registry.register_tool(
        create_booking, group="booking_management", auth_required=True, is_mutation=True, idempotent=False
    )
    registry.register_tool(
        cancel_booking, group="booking_management", auth_required=True, is_mutation=True, idempotent=False
    )
    registry.register_tool(
        modify_booking, group="booking_management", auth_required=True, is_mutation=True, idempotent=False
    )
