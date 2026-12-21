"""Optional MongoDB conversation memory with strict session ownership & TTL."""

from __future__ import annotations

import logging
import re
from datetime import datetime, timedelta, timezone
from typing import Any

from app.config.settings import get_settings

logger = logging.getLogger("smartstayx.ai.chat_store")

_SAFE_ID = re.compile(r"[^a-zA-Z0-9_.:-]")


def _sanitize_id(value: str | None, max_len: int = 120) -> str:
    return _SAFE_ID.sub("", str(value or ""))[:max_len]


def _get_db():
    uri = get_settings().mongodb_uri.strip()
    if not uri:
        return None, None
    try:
        from pymongo import MongoClient

        client = MongoClient(uri, serverSelectionTimeoutMS=2000, connectTimeoutMS=2000)
        return client, client[get_settings().chatbot_db_name]
    except Exception as exc:  # noqa: BLE001
        logger.warning("MongoDB unavailable for chat memory: %s", type(exc).__name__)
        return None, None


def _is_expired(session_doc: dict[str, Any], now: datetime | None = None) -> bool:
    expires_at = session_doc.get("expires_at")
    if not isinstance(expires_at, datetime):
        return False
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    return expires_at <= (now or datetime.now(timezone.utc))


def load_conversation_history(
    conversation_id: str | None,
    *,
    user_id: str | None = None,
    limit: int = 6,
) -> list[dict[str, str]]:
    """Return recent turns if conversation exists, is unexpired, and matches owner."""
    sid = _sanitize_id(conversation_id)
    if not sid:
        return []
    client, db = _get_db()
    if db is None:
        return []
    try:
        session = db["chat_sessions"].find_one({"session_id": sid})
        if not session or _is_expired(session):
            return []
        owner = session.get("user_id")
        if owner and user_id and owner != _sanitize_id(user_id):
            return []
        if owner and not user_id:
            return []
        rows = list(
            db["chat_messages"]
            .find({"session_id": sid}, {"role": 1, "content": 1, "_id": 0})
            .sort("created_at", -1)
            .limit(max(1, min(limit, 20)))
        )
        rows.reverse()
        return [
            {"role": "assistant" if r.get("role") == "assistant" else "user", "content": str(r.get("content") or "")}
            for r in rows
            if r.get("content")
        ]
    except Exception as exc:  # noqa: BLE001
        logger.warning("Failed loading chat history: %s", type(exc).__name__)
        return []
    finally:
        if client is not None:
            client.close()


def save_conversation_turn(
    conversation_id: str | None,
    *,
    user_message: str,
    assistant_reply: str,
    user_id: str | None = None,
    locale: str = "en",
) -> None:
    """Persist user + assistant turns when MongoDB is configured; never fails the response."""
    sid = _sanitize_id(conversation_id)
    if not sid:
        return
    client, db = _get_db()
    if db is None:
        return
    now = datetime.now(timezone.utc)
    ttl = timedelta(hours=get_settings().session_ttl_hours)
    uid = _sanitize_id(user_id) or None
    try:
        session = db["chat_sessions"].find_one({"session_id": sid})
        if session and session.get("user_id") and session.get("user_id") != uid:
            return
        db["chat_sessions"].update_one(
            {"session_id": sid},
            {
                "$set": {"updated_at": now, "expires_at": now + ttl, "locale": locale},
                "$setOnInsert": {"session_id": sid, "user_id": uid, "created_at": now},
            },
            upsert=True,
        )
        db["chat_messages"].insert_many(
            [
                {"session_id": sid, "role": "user", "content": user_message[:1000], "created_at": now},
                {"session_id": sid, "role": "assistant", "content": assistant_reply[:4000], "created_at": now},
            ]
        )
    except Exception as exc:  # noqa: BLE001
        logger.warning("Failed saving chat turn: %s", type(exc).__name__)
    finally:
        if client is not None:
            client.close()
