"""Security package exports for SmartStayX MCP."""
from smartstayx_mcp.security.audit import log_mcp_audit
from smartstayx_mcp.security.auth import (
    AuthContext,
    clear_auth_cache,
    enforce_hotel_access,
    normalize_role,
    require_roles,
    resolve_auth_context,
    validate_booking_ownership,
    validate_token_format,
)
from smartstayx_mcp.security.confirmation import ConfirmationManager, confirmation_manager
from smartstayx_mcp.security.idempotency import IdempotencyStore, idempotency_store
from smartstayx_mcp.security.rate_limit import MCPRateLimiter, rate_limiter
from smartstayx_mcp.security.validation import (
    normalize_service_type,
    sanitize_short_text,
    validate_dates,
    validate_guests,
    validate_limit,
    validate_object_id,
    validate_payment_method,
)

__all__ = [
    "AuthContext",
    "ConfirmationManager",
    "IdempotencyStore",
    "MCPRateLimiter",
    "clear_auth_cache",
    "confirmation_manager",
    "enforce_hotel_access",
    "idempotency_store",
    "log_mcp_audit",
    "normalize_role",
    "normalize_service_type",
    "rate_limiter",
    "require_roles",
    "resolve_auth_context",
    "sanitize_short_text",
    "validate_booking_ownership",
    "validate_dates",
    "validate_guests",
    "validate_limit",
    "validate_object_id",
    "validate_payment_method",
    "validate_token_format",
]
