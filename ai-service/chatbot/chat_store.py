"""Persistent MongoDB store for chatbot sessions, messages, knowledge, and analytics."""
import logging
import os
import re
import time
from datetime import datetime, timedelta, timezone

from pymongo import ASCENDING, DESCENDING
from pymongo.errors import PyMongoError

from db import DatabaseError, get_chatbot_db
from hotel_data import HOTEL, RECOMMENDATIONS

logger = logging.getLogger("smartstayx.chat_store")

VALID_ROLES = {"user", "assistant", "system", "tool"}
_SESSION_ID_RE = re.compile(r"^[A-Za-z0-9_.:-]{1,64}$")
_USER_ID_RE = re.compile(r"^[A-Za-z0-9_.:@-]{1,128}$")
_SENSITIVE_KEYS = {"api_key", "apikey", "password", "secret", "token", "authorization", "cookie"}


class SessionExpiredError(RuntimeError):
    """Raised when a session has passed its expiration timestamp or was expired."""


def _now():
    return datetime.now(timezone.utc)


def _int_env(name, default):
    raw = os.getenv(name)
    if raw is None or raw.strip() == "":
        return default
    try:
        return max(0, int(raw))
    except ValueError:
        return default


def sanitize_session_id(session_id):
    cleaned = str(session_id or "").strip()
    if not _SESSION_ID_RE.match(cleaned):
        raise ValueError("Invalid session_id format")
    return cleaned


def sanitize_user_id(user_id):
    if user_id is None:
        return None
    cleaned = str(user_id).strip()
    if not cleaned:
        return None
    if not _USER_ID_RE.match(cleaned):
        raise ValueError("Invalid user_id format")
    return cleaned


def sanitize_text(text, max_len=4000):
    raw = str(text or "")
    # Strip ASCII control characters except tab/newline
    cleaned = "".join(ch for ch in raw if ch in ("\n", "\t") or ord(ch) >= 32)
    return cleaned.strip()[:max_len]


def sanitize_metadata(metadata):
    """Remove sensitive credential keys and enforce shallow safe values."""
    if not isinstance(metadata, dict):
        return {}
    safe = {}
    for k, v in metadata.items():
        key = str(k)[:64]
        if key.lower() in _SENSITIVE_KEYS:
            continue
        if isinstance(v, (str, int, float, bool)) or v is None:
            safe[key] = v[:500] if isinstance(v, str) else v
        elif isinstance(v, list):
            safe[key] = v[:20]
    return safe


def _as_utc(dt):
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def _assert_session_ownership(session_doc, caller_user_id):
    """Prevent cross-user access between authenticated users and anonymous sessions."""
    owner_id = session_doc.get("user_id")
    if owner_id != caller_user_id:
        raise PermissionError("Session does not belong to the current user")


def _is_expired(session_doc, now=None):
    if session_doc.get("status") == "expired":
        return True
    exp = _as_utc(session_doc.get("expires_at"))
    if exp is not None and exp <= (now or _now()):
        return True
    return False


def get_or_create_session(session_id, user_id=None, metadata=None):
    """Create a new session or return an existing active session after ownership validation."""
    sid = sanitize_session_id(session_id)
    uid = sanitize_user_id(user_id)
    now = _now()
    ttl_days = _int_env("CHAT_SESSION_TTL_DAYS", 30)
    expires_at = now + timedelta(days=ttl_days) if ttl_days > 0 else None

    try:
        cdb = get_chatbot_db()
        sessions = cdb["chatbot_sessions"]
        existing = sessions.find_one({"session_id": sid})

        if existing:
            if existing.get("user_id") is None and uid is not None:
                # Allow an authenticated user to claim their own anonymous browser session
                sessions.update_one(
                    {"session_id": sid},
                    {"$set": {"user_id": uid, "is_anonymous": False}},
                )
                existing["user_id"] = uid
                existing["is_anonymous"] = False
            _assert_session_ownership(existing, uid)
            if _is_expired(existing, now):
                sessions.update_one({"session_id": sid}, {"$set": {"status": "expired"}})
                raise SessionExpiredError("Session has expired")
            sessions.update_one(
                {"session_id": sid},
                {"$set": {"updated_at": now, "expires_at": expires_at}},
            )
            existing["updated_at"] = now
            existing["expires_at"] = expires_at
            return existing

        doc = {
            "session_id": sid,
            "user_id": uid,
            "is_anonymous": uid is None,
            "status": "active",
            "message_count": 0,
            "metadata": sanitize_metadata(metadata),
            "created_at": now,
            "updated_at": now,
            "expires_at": expires_at,
        }
        sessions.insert_one(doc)
        log_analytics_event("session_created", session_id=sid, user_id=uid,
                            metadata={"is_anonymous": uid is None})
        return doc
    except PyMongoError as exc:
        logger.error("Failed get_or_create_session: %s", type(exc).__name__)
        raise DatabaseError("Database error while accessing chat session") from exc


def get_session(session_id, user_id=None):
    """Retrieve an active session if it exists, is not expired, and passes ownership check."""
    sid = sanitize_session_id(session_id)
    uid = sanitize_user_id(user_id)
    try:
        cdb = get_chatbot_db()
        doc = cdb["chatbot_sessions"].find_one({"session_id": sid})
        if not doc:
            return None
        _assert_session_ownership(doc, uid)
        if _is_expired(doc):
            cdb["chatbot_sessions"].update_one({"session_id": sid}, {"$set": {"status": "expired"}})
            raise SessionExpiredError("Session has expired")
        return doc
    except PyMongoError as exc:
        logger.error("Failed get_session: %s", type(exc).__name__)
        raise DatabaseError("Database error while retrieving chat session") from exc


def expire_session(session_id, user_id=None):
    """Explicitly mark a session as expired after validating ownership."""
    sid = sanitize_session_id(session_id)
    uid = sanitize_user_id(user_id)
    try:
        cdb = get_chatbot_db()
        doc = cdb["chatbot_sessions"].find_one({"session_id": sid})
        if not doc:
            return False
        _assert_session_ownership(doc, uid)
        cdb["chatbot_sessions"].update_one(
            {"session_id": sid},
            {"$set": {"status": "expired", "updated_at": _now()}},
        )
        return True
    except PyMongoError as exc:
        logger.error("Failed expire_session: %s", type(exc).__name__)
        raise DatabaseError("Database error while expiring chat session") from exc


def save_message(session_id, role, content, user_id=None, language="en", metadata=None, verify_session=True):
    """Persist a single chat message to `chatbot_messages` after ownership validation."""
    if role not in VALID_ROLES:
        raise ValueError(f"Invalid message role: {role}")
    sid = sanitize_session_id(session_id)
    uid = sanitize_user_id(user_id)
    clean_content = sanitize_text(content)
    lang = sanitize_text(language or "en", max_len=16) or "en"

    # Ensure session exists, is active, and belongs to caller
    if verify_session:
        get_or_create_session(sid, user_id=uid)

    now = _now()
    retention_days = _int_env("CHAT_MESSAGE_RETENTION_DAYS", 90)
    expires_at = now + timedelta(days=retention_days) if retention_days > 0 else None

    doc = {
        "session_id": sid,
        "user_id": uid,
        "role": role,
        "content": clean_content,
        "language": lang,
        "metadata": sanitize_metadata(metadata),
        "timestamp": now,
        "expires_at": expires_at,
    }
    try:
        cdb = get_chatbot_db()
        cdb["chatbot_messages"].insert_one(doc)
        cdb["chatbot_sessions"].update_one(
            {"session_id": sid},
            {"$set": {"updated_at": now}, "$inc": {"message_count": 1}},
        )
        return doc
    except PyMongoError as exc:
        logger.error("Failed save_message: %s", type(exc).__name__)
        raise DatabaseError("Database error while saving chat message") from exc


def get_history(session_id, user_id=None, limit=30, skip=0, include_internal=False):
    """Return paginated conversation history in chronological order."""
    session = get_session(session_id, user_id=user_id)
    if session is None:
        return []

    safe_limit = max(1, min(int(limit), 100))
    safe_skip = max(0, int(skip))
    query = {"session_id": session["session_id"]}
    if not include_internal:
        query["role"] = {"$in": ["user", "assistant"]}
        query["content"] = {"$ne": ""}

    try:
        cdb = get_chatbot_db()
        cursor = (
            cdb["chatbot_messages"]
            .find(query, {"_id": 0})
            .sort("timestamp", ASCENDING)
            .skip(safe_skip)
            .limit(safe_limit)
        )
        return list(cursor)
    except PyMongoError as exc:
        logger.error("Failed get_history: %s", type(exc).__name__)
        raise DatabaseError("Database error while fetching chat history") from exc


def restore_conversation(session_id, user_id=None, limit=30):
    """Restore the most recent `limit` messages formatted for LLM context."""
    session = get_session(session_id, user_id=user_id)
    if session is None:
        return []

    safe_limit = max(1, min(int(limit), 100))
    try:
        cdb = get_chatbot_db()
        recent_desc = list(
            cdb["chatbot_messages"]
            .find({"session_id": session["session_id"]}, {"_id": 0})
            .sort("timestamp", DESCENDING)
            .limit(safe_limit)
        )
    except PyMongoError as exc:
        logger.error("Failed restore_conversation: %s", type(exc).__name__)
        raise DatabaseError("Database error while restoring conversation") from exc

    recent_desc.reverse()
    # Never start LLM history with an orphan tool or assistant message
    while recent_desc and recent_desc[0].get("role") != "user":
        recent_desc.pop(0)

    messages = []
    for m in recent_desc:
        entry = {"role": m["role"], "content": m.get("content", "")}
        meta = m.get("metadata") or {}
        if m["role"] == "assistant" and meta.get("tool_calls"):
            entry["tool_calls"] = meta["tool_calls"]
        elif m["role"] == "tool" and meta.get("tool_call_id"):
            entry["tool_call_id"] = meta["tool_call_id"]
        messages.append(entry)
    return messages


_BRAND_CACHE = {"data": None, "expires": 0.0}


def get_brand_knowledge():
    """Fetch brand facts from `chatbot_knowledge` (cached 5m), falling back to `HOTEL`."""
    now = time.monotonic()
    if _BRAND_CACHE["data"] is not None and now < _BRAND_CACHE["expires"]:
        return _BRAND_CACHE["data"]
    try:
        cdb = get_chatbot_db()
        doc = cdb["chatbot_knowledge"].find_one({"key": "brand_config", "is_active": True})
        if doc and isinstance(doc.get("data"), dict):
            _BRAND_CACHE["data"] = doc["data"]
            _BRAND_CACHE["expires"] = now + 300.0
            return doc["data"]
    except Exception as exc:
        logger.warning("Falling back to static HOTEL config: %s", type(exc).__name__)
    return HOTEL


def query_recommendations(category="any", preference=""):
    """Fetch recommendations from `chatbot_recommendations`, falling back to static data."""
    words = [w for w in str(preference or "").lower().split() if len(w) > 2]
    try:
        cdb = get_chatbot_db()
        q = {"is_active": True}
        if category and category != "any":
            q["category"] = category
        items = list(cdb["chatbot_recommendations"].find(q, {"_id": 0}))
    except Exception as exc:
        logger.warning("Falling back to static RECOMMENDATIONS: %s", type(exc).__name__)
        items = [r for r in RECOMMENDATIONS if category == "any" or r["category"] == category]

    if not items:
        items = [r for r in RECOMMENDATIONS if category == "any" or r["category"] == category]

    scored = []
    for r in items:
        hay = f"{r.get('tags', '')} {r.get('name', '').lower()}".lower()
        scored.append((sum(w in hay for w in words), r))
    scored.sort(key=lambda x: -x[0])
    return [r for _, r in scored[:4]]


def log_analytics_event(event_type, session_id=None, user_id=None, metadata=None):
    """Record non-PII chatbot analytics events (never stores raw message text)."""
    try:
        cdb = get_chatbot_db()
        cdb["chatbot_analytics"].insert_one({
            "event_type": sanitize_text(event_type, max_len=64),
            "session_id": sanitize_session_id(session_id) if session_id else None,
            "user_id": sanitize_user_id(user_id),
            "metadata": sanitize_metadata(metadata),
            "timestamp": _now(),
        })
    except Exception as exc:
        logger.debug("Analytics event skipped: %s", type(exc).__name__)
