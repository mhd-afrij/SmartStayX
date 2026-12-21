"""Request-scoped Clerk JWT verification, RBAC, and ownership validation for MCP."""
from dataclasses import dataclass, field
import logging
import time

from services.backend_client import api_request

logger = logging.getLogger("smartstayx.mcp.auth")

CANONICAL_ROLES = {
    "SUPER_ADMIN",
    "HOTEL_OWNER",
    "HOTEL_MANAGER",
    "RECEPTIONIST",
    "STAFF",
    "GUEST",
}

ROLE_ALIASES = {
    "user": "GUEST",
    "guest": "GUEST",
    "owner": "HOTEL_OWNER",
    "hotelowner": "HOTEL_OWNER",
    "hotel_owner": "HOTEL_OWNER",
    "hotel_manager": "HOTEL_MANAGER",
    "manager": "HOTEL_MANAGER",
    "receptionist": "RECEPTIONIST",
    "staff": "STAFF",
    "admin": "SUPER_ADMIN",
    "super_admin": "SUPER_ADMIN",
    "superadmin": "SUPER_ADMIN",
}

_TOKEN_CACHE = {}
_TOKEN_CACHE_TTL_SEC = 60.0


@dataclass(frozen=True)
class AuthContext:
    """Immutable, request-scoped verified identity. Never stored globally."""

    user_id: str
    role: str = "GUEST"
    email: str = ""
    name: str = ""
    hotel_ids: tuple = field(default_factory=tuple)
    token: str = ""


def normalize_role(role_value):
    raw = str(role_value or "GUEST").strip()
    if raw.upper() in CANONICAL_ROLES:
        return raw.upper()
    return ROLE_ALIASES.get(raw.lower(), "GUEST")


def validate_token_format(auth_token):
    token = str(auth_token or "").strip()
    if not token or len(token) < 10:
        raise PermissionError("Authentication required: valid Bearer token missing.")
    return token


def resolve_auth_context(auth_token, *, use_cache=True):
    """Verify Clerk JWT with Express `/api/user` and return request-scoped AuthContext."""
    token = validate_token_format(auth_token)
    now = time.monotonic()

    if use_cache:
        cached = _TOKEN_CACHE.get(token)
        if cached and (now - cached[0]) < _TOKEN_CACHE_TTL_SEC:
            return cached[1]

    data, err = api_request("GET", "/api/user", auth_token=token, timeout=5.0)
    if err:
        code = err["error"]["code"]
        msg = err["error"]["message"]
        if code == "UNAUTHORIZED":
            raise PermissionError(msg)
        raise RuntimeError(msg)

    user = data.get("user") or {}
    uid = user.get("id") or user.get("_id") or user.get("clerkId")
    if not uid:
        raise PermissionError("Verified token missing user identity.")

    role = normalize_role(data.get("role") or user.get("role"))
    hotel_ids = tuple(str(h) for h in (user.get("hotelIds") or data.get("hotelIds") or []) if h)
    ctx = AuthContext(
        user_id=str(uid),
        role=role,
        email=str(user.get("email") or ""),
        name=str(user.get("name") or ""),
        hotel_ids=hotel_ids,
        token=token,
    )
    if use_cache:
        _TOKEN_CACHE[token] = (now, ctx)
    return ctx


def clear_auth_cache():
    _TOKEN_CACHE.clear()


def require_roles(ctx, allowed_roles):
    if ctx is None:
        raise PermissionError("Authentication required.")
    normalized = {normalize_role(r) for r in allowed_roles}
    if ctx.role not in normalized and ctx.role != "SUPER_ADMIN":
        raise PermissionError(f"Insufficient permissions for role '{ctx.role}'.")


def enforce_hotel_access(ctx, hotel_id, *, owner_hotel_ids=None):
    """Verify hotel-level access for owner/staff actions; guests cannot manage hotels."""
    require_roles(ctx, {"HOTEL_OWNER", "HOTEL_MANAGER", "RECEPTIONIST", "STAFF", "SUPER_ADMIN"})
    if ctx.role == "SUPER_ADMIN":
        return True
    allowed = set(ctx.hotel_ids) | set(str(h) for h in (owner_hotel_ids or []) if h)
    if str(hotel_id) not in allowed:
        raise PermissionError("Forbidden: hotel access denied for this account.")
    return True


def validate_booking_ownership(booking, ctx):
    """Verify authenticated user owns the booking (or is SUPER_ADMIN)."""
    if ctx is None:
        raise PermissionError("Authentication required.")
    if ctx.role == "SUPER_ADMIN":
        return True
    owner = booking.get("user")
    if isinstance(owner, dict):
        owner_id = str(owner.get("_id") or owner.get("id") or "")
    else:
        owner_id = str(owner or "")
    if owner_id and owner_id != str(ctx.user_id):
        raise PermissionError("Forbidden: booking belongs to another user.")
    return True
