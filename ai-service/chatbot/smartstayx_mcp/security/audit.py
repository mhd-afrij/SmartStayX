"""Structured security & operation audit logger for SmartStayX MCP."""
from datetime import datetime, timezone
import logging

logger = logging.getLogger("smartstayx.mcp.audit")

_SENSITIVE_KEYS = {"auth_token", "token", "authorization", "password", "secret", "api_key"}


def _redact(data):
    if not isinstance(data, dict):
        return data
    clean = {}
    for k, v in data.items():
        if str(k).lower() in _SENSITIVE_KEYS:
            clean[k] = "[REDACTED]"
        elif isinstance(v, dict):
            clean[k] = _redact(v)
        else:
            clean[k] = v
    return clean


def log_mcp_audit(action, *, user_id=None, role=None, status="ok", details=None):
    """Record a sanitized MCP audit event (never logs tokens or secrets)."""
    entry = {
        "action": str(action),
        "user_id": str(user_id or "anonymous"),
        "role": str(role or "GUEST"),
        "status": str(status),
        "details": _redact(details or {}),
        "timestamp": datetime.now(timezone.utc),
    }
    logger.info(
        "mcp_audit action=%s user=%s role=%s status=%s",
        entry["action"],
        entry["user_id"],
        entry["role"],
        entry["status"],
    )
    try:
        import db
        if getattr(db, "_client", None) is not None:
            database = db.get_db()
            if database is not None:
                database["mcp_audit_logs"].insert_one(entry)
    except Exception:
        pass
