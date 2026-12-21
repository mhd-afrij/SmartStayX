"""Persistent idempotency store for mutating MCP operations (MongoDB + in-memory fallback)."""
from datetime import datetime, timedelta, timezone
import logging
import threading

logger = logging.getLogger("smartstayx.mcp.idempotency")

DEFAULT_TTL_HOURS = 24


class IdempotencyStore:
    """User- and action-scoped idempotency store preventing duplicate bookings/mutations."""

    def __init__(self, ttl_hours=DEFAULT_TTL_HOURS):
        self.ttl_hours = int(ttl_hours)
        self._lock = threading.Lock()
        self._memory = {}

    @staticmethod
    def _compose_key(user_id, action, key):
        return f"{user_id}:{action}:{key}"

    @staticmethod
    def _get_collection():
        try:
            import db
            if getattr(db, "_client", None) is not None:
                database = db.get_db()
                if database is not None:
                    return database["mcp_idempotency"]
        except Exception:
            pass
        return None

    def get(self, *, user_id, action, key):
        if not key:
            return None
        composite = self._compose_key(user_id, action, key)
        now = datetime.now(timezone.utc)

        with self._lock:
            entry = self._memory.get(composite)
            if entry:
                if entry["expires_at"] > now:
                    return entry["result"]
                self._memory.pop(composite, None)

        col = self._get_collection()
        if col is not None:
            try:
                doc = col.find_one({"_id": composite})
                if doc:
                    exp = doc.get("expires_at")
                    if exp and exp.tzinfo is None:
                        exp = exp.replace(tzinfo=timezone.utc)
                    if not exp or exp > now:
                        return doc.get("result")
            except Exception as exc:
                logger.debug("Idempotency DB lookup skipped (%s)", type(exc).__name__)
        return None

    def set(self, *, user_id, action, key, result):
        if not key:
            return
        composite = self._compose_key(user_id, action, key)
        now = datetime.now(timezone.utc)
        expires_at = now + timedelta(hours=self.ttl_hours)

        with self._lock:
            self._memory[composite] = {"result": result, "expires_at": expires_at}

        col = self._get_collection()
        if col is not None:
            try:
                col.update_one(
                    {"_id": composite},
                    {
                        "$set": {
                            "user_id": str(user_id),
                            "action": action,
                            "key": key,
                            "result": result,
                            "created_at": now,
                            "expires_at": expires_at,
                        }
                    },
                    upsert=True,
                )
            except Exception as exc:
                logger.debug("Idempotency DB save skipped (%s)", type(exc).__name__)

    def clear(self):
        with self._lock:
            self._memory.clear()


idempotency_store = IdempotencyStore()
