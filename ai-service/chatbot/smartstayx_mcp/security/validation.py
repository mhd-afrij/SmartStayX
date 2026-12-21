"""Strict argument validation helpers for SmartStayX MCP tools."""
import re
from datetime import date

OBJECT_ID_RE = re.compile(r"^[0-9a-fA-F]{24}$")
SAFE_KEY_RE = re.compile(r"^[A-Za-z0-9_.:-]{1,80}$")

SERVICE_CATEGORY_MAP = {
    "room_service": "Room Service",
    "room service": "Room Service",
    "housekeeping": "Housekeeping",
    "maintenance": "Maintenance",
    "other": "Other",
}

PAYMENT_METHODS = {"Stripe", "Pay At Hotel"}


def validate_object_id(value, field_name="id"):
    cleaned = str(value or "").strip()
    if not OBJECT_ID_RE.match(cleaned):
        raise ValueError(f"Invalid {field_name}: must be a 24-character hex ID.")
    return cleaned


def validate_dates(check_in_date, check_out_date):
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


def validate_guests(guests, *, minimum=1, maximum=20):
    try:
        count = int(guests)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"guests must be an integer between {minimum} and {maximum}.") from exc
    if count < minimum or count > maximum:
        raise ValueError(f"guests must be between {minimum} and {maximum}.")
    return count


def validate_limit(limit, *, minimum=1, maximum=50, default=10):
    try:
        val = int(limit if limit is not None else default)
    except (TypeError, ValueError):
        return default
    return max(minimum, min(val, maximum))


def validate_payment_method(payment_method):
    cleaned = str(payment_method or "Pay At Hotel").strip()
    if cleaned not in PAYMENT_METHODS:
        raise ValueError("payment_method must be 'Pay At Hotel' or 'Stripe'.")
    return cleaned


def normalize_service_type(category):
    key = str(category or "").strip().lower()
    if key not in SERVICE_CATEGORY_MAP:
        allowed = sorted({"room_service", "housekeeping", "maintenance", "other"})
        raise ValueError(f"category must be one of {allowed}.")
    return SERVICE_CATEGORY_MAP[key]


def sanitize_short_text(value, *, max_len=200, field_name="text", required=False):
    cleaned = " ".join(str(value or "").split()).strip()[:max_len]
    if required and not cleaned:
        raise ValueError(f"{field_name} cannot be empty.")
    return cleaned
