"""Guest profile, preferences, and customer support MCP tools."""
from services.backend_client import api_request, err, ok
from smartstayx_mcp.security import (
    log_mcp_audit,
    rate_limiter,
    resolve_auth_context,
    sanitize_short_text,
    validate_object_id,
)


def _authenticate(auth_token):
    try:
        return resolve_auth_context(auth_token), None
    except PermissionError as exc:
        return None, err("UNAUTHORIZED", str(exc))
    except RuntimeError as exc:
        return None, err("AUTH_SERVICE_UNAVAILABLE", str(exc))


def get_guest_profile(auth_token: str) -> dict:
    """Retrieve authenticated guest profile via Express /api/user (redacting sensitive secrets)."""
    ctx, auth_err = _authenticate(auth_token)
    if auth_err:
        return auth_err

    data, api_err = api_request("GET", "/api/user", auth_token=auth_token)
    if api_err:
        return api_err

    user = data.get("user") or {}
    profile = data.get("profile") or {}
    return ok({
        "user_id": ctx.user_id,
        "role": ctx.role,
        "name": user.get("name", ""),
        "country": profile.get("country", ""),
        "preferred_language": profile.get("preferredLanguage", "en"),
        "preferred_currency": profile.get("preferredCurrency", "USD"),
        "recent_searched_cities": data.get("recentSearchedCities", []),
    })


def get_guest_preferences(auth_token: str) -> dict:
    """Retrieve authenticated guest stay preferences via Express /api/user."""
    _, auth_err = _authenticate(auth_token)
    if auth_err:
        return auth_err

    data, api_err = api_request("GET", "/api/user", auth_token=auth_token)
    if api_err:
        return api_err

    profile = data.get("profile") or {}
    return ok({
        "preferred_language": profile.get("preferredLanguage", "en"),
        "preferred_currency": profile.get("preferredCurrency", "USD"),
        "preferences": profile.get("preferences") or {},
    })


def update_guest_preferences(
    auth_token: str,
    preferred_language: str = "",
    preferred_currency: str = "",
    room_type: str = "",
    travel_purpose: str = "",
    special_requests: str = "",
) -> dict:
    """Update authenticated guest preferences via Express PUT /api/user/profile."""
    ctx, auth_err = _authenticate(auth_token)
    if auth_err:
        return auth_err

    if not rate_limiter.check(ctx.user_id, is_mutation=True):
        return err("RATE_LIMITED", "Too many profile update requests. Please wait.")

    current_data, api_err = api_request("GET", "/api/user", auth_token=auth_token)
    if api_err:
        return api_err
    current_profile = current_data.get("profile") or {}
    current_prefs = current_profile.get("preferences") or {}

    payload = {
        "phone": current_profile.get("phone", ""),
        "dateOfBirth": current_profile.get("dateOfBirth", ""),
        "country": current_profile.get("country", ""),
        "preferredLanguage": sanitize_short_text(preferred_language, max_len=16) or current_profile.get("preferredLanguage", "en"),
        "preferredCurrency": sanitize_short_text(preferred_currency, max_len=8) or current_profile.get("preferredCurrency", "USD"),
        "preferences": {
            "roomType": sanitize_short_text(room_type, max_len=64) or current_prefs.get("roomType", ""),
            "amenities": current_prefs.get("amenities", []),
            "destinations": current_prefs.get("destinations", []),
            "travelPurpose": sanitize_short_text(travel_purpose, max_len=80) or current_prefs.get("travelPurpose", ""),
            "specialRequests": sanitize_short_text(special_requests, max_len=500) or current_prefs.get("specialRequests", ""),
        },
    }

    data, api_err = api_request("PUT", "/api/user/profile", json_body=payload, auth_token=auth_token)
    if api_err:
        return api_err

    log_mcp_audit("update_guest_preferences", user_id=ctx.user_id, role=ctx.role, status="ok")
    return ok({"message": data.get("message", "Preferences updated."), "profile": payload})


def create_support_request(
    booking_id: str,
    subject: str,
    auth_token: str,
    message: str = "",
) -> dict:
    """Create a customer support conversation for a guest booking via Express /api/support/conversations."""
    ctx, auth_err = _authenticate(auth_token)
    if auth_err:
        return auth_err

    try:
        bid = validate_object_id(booking_id, "booking_id")
        clean_subject = sanitize_short_text(subject, max_len=120, field_name="subject", required=True)
    except ValueError as exc:
        return err("VALIDATION_ERROR", str(exc))

    data, api_err = api_request(
        "POST",
        "/api/support/conversations",
        json_body={"bookingId": bid, "subject": clean_subject},
        auth_token=auth_token,
    )
    if api_err:
        return api_err

    conv = data.get("conversation") or {}
    conv_id = str(conv.get("_id") or conv.get("id") or "")
    clean_msg = sanitize_short_text(message, max_len=1000)
    if conv_id and clean_msg:
        api_request(
            "POST",
            "/api/support/messages",
            json_body={"conversationId": conv_id, "text": clean_msg},
            auth_token=auth_token,
        )

    log_mcp_audit("create_support_request", user_id=ctx.user_id, role=ctx.role, status="ok", details={"booking_id": bid})
    return ok({
        "conversation_id": conv_id,
        "booking_id": bid,
        "status": conv.get("status", "open"),
        "subject": clean_subject,
    })


def get_support_request_status(conversation_id: str, auth_token: str) -> dict:
    """Retrieve a guest's support conversation status via Express /api/support/conversations/:id."""
    try:
        cid = validate_object_id(conversation_id, "conversation_id")
    except ValueError as exc:
        return err("VALIDATION_ERROR", str(exc))

    _, auth_err = _authenticate(auth_token)
    if auth_err:
        return auth_err

    data, api_err = api_request("GET", f"/api/support/conversations/{cid}", auth_token=auth_token)
    if api_err:
        return api_err

    conv = data.get("conversation") or {}
    return ok({
        "conversation_id": cid,
        "status": conv.get("status", "open"),
        "subject": conv.get("subject", ""),
        "message_count": len(conv.get("messages") or []),
    })


def register(registry):
    registry.register_tool(get_guest_profile, group="guest_profile", auth_required=True)
    registry.register_tool(get_guest_preferences, group="guest_profile", auth_required=True)
    registry.register_tool(
        update_guest_preferences, group="guest_profile", auth_required=True, is_mutation=True, idempotent=True
    )
    registry.register_tool(
        create_support_request, group="guest_profile", auth_required=True, is_mutation=True, idempotent=False
    )
    registry.register_tool(get_support_request_status, group="guest_profile", auth_required=True)
