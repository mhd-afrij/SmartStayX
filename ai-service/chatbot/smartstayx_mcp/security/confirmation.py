"""Server-side booking confirmation manager (MongoDB-backed with in-memory fallback)."""
import hashlib
import logging
import secrets
import threading
import time

logger = logging.getLogger("smartstayx.mcp.confirmation")

DEFAULT_CONFIRMATION_TTL_SEC = 600


class ConfirmationManager:
    """Stores single-use, user-bound, parameter-bound booking confirmation tokens."""

    def __init__(self, ttl_seconds=DEFAULT_CONFIRMATION_TTL_SEC):
        self.ttl_seconds = int(ttl_seconds)
        self._lock = threading.Lock()
        self._tokens = {}

    @staticmethod
    def _get_collection():
        try:
            import db
            if getattr(db, "_client", None) is not None:
                database = db.get_db()
                if database is not None:
                    return database["mcp_confirmation_tokens"]
        except Exception:
            pass
        return None

    @staticmethod
    def _fingerprint(user_id, room_id, check_in_date, check_out_date, guests, total_price, payment_method):
        raw = f"{user_id}|{room_id}|{check_in_date}|{check_out_date}|{int(guests)}|{float(total_price):.2f}|{payment_method}"
        return hashlib.sha256(raw.encode("utf-8")).hexdigest()

    def issue(self, *, user_id, room_id, check_in_date, check_out_date, guests, total_price, payment_method):
        """Create a server-side confirmation token bound to exact booking details & user."""
        now = time.time()
        token = f"cnf_{secrets.token_urlsafe(18)}"
        fp = self._fingerprint(user_id, room_id, check_in_date, check_out_date, guests, total_price, payment_method)
        record = {
            "_id": token,
            "user_id": str(user_id),
            "fingerprint": fp,
            "room_id": str(room_id),
            "check_in_date": check_in_date,
            "check_out_date": check_out_date,
            "guests": int(guests),
            "total_price": float(total_price),
            "payment_method": payment_method,
            "expires_at": now + self.ttl_seconds,
            "used": False,
        }
        with self._lock:
            self._prune_expired_locked(now)
            self._tokens[token] = dict(record)

        col = self._get_collection()
        if col is not None:
            try:
                col.insert_one(dict(record))
            except Exception as exc:
                logger.debug("Confirmation DB save skipped (%s)", type(exc).__name__)

        return token, int(self.ttl_seconds)

    def verify_and_consume(
        self,
        token,
        *,
        user_id,
        room_id,
        check_in_date,
        check_out_date,
        guests,
        total_price,
        payment_method,
    ):
        """Verify ownership, expiry, and exact booking parameters; consume single-use token atomically."""
        clean = str(token or "").strip()
        if not clean:
            raise PermissionError(
                "Server-side confirmation_token is required. Call prepare_booking_confirmation first."
            )

        now = time.time()
        expected_fp = self._fingerprint(
            user_id, room_id, check_in_date, check_out_date, guests, total_price, payment_method
        )

        # Check DB first if in-memory cache doesn't have it (e.g., after server restart)
        with self._lock:
            record = self._tokens.get(clean)
            if record is None:
                col = self._get_collection()
                if col is not None:
                    try:
                        record = col.find_one({"_id": clean})
                    except Exception:
                        record = None
            if not record:
                raise PermissionError("Invalid or unknown booking confirmation_token.")
            if record["used"]:
                raise PermissionError("Booking confirmation_token has already been used.")
            if now > record["expires_at"]:
                self._tokens.pop(clean, None)
                raise PermissionError("Booking confirmation_token has expired. Re-verify availability and price.")
            if record["user_id"] != str(user_id):
                raise PermissionError("Forbidden: confirmation_token belongs to another user.")
            if record["fingerprint"] != expected_fp:
                raise ValueError("Booking details changed after confirmation; please re-confirm updated price and dates.")
            record["used"] = True
            self._tokens[clean] = record

        col = self._get_collection()
        if col is not None:
            try:
                updated = col.find_one_and_update(
                    {"_id": clean, "used": False},
                    {"$set": {"used": True}},
                )
                if updated is None and col.find_one({"_id": clean}) is not None:
                    raise PermissionError("Booking confirmation_token has already been used.")
            except PermissionError:
                raise
            except Exception as exc:
                logger.debug("Confirmation DB consume skipped (%s)", type(exc).__name__)
        return True

    def clear(self):
        with self._lock:
            self._tokens.clear()

    def _prune_expired_locked(self, now):
        expired = [k for k, v in self._tokens.items() if now > v["expires_at"] or v["used"]]
        for k in expired[:200]:
            self._tokens.pop(k, None)


confirmation_manager = ConfirmationManager()
