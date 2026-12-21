"""Redis-backed rate limiter with thread-safe in-memory sliding-window fallback."""
from collections import defaultdict, deque
import logging
import os
import threading
import time

logger = logging.getLogger("smartstayx.mcp.rate_limit")

_REDIS_CLIENT = None
_REDIS_CHECKED_URL = None


def _get_redis():
    global _REDIS_CLIENT, _REDIS_CHECKED_URL
    url = os.getenv("REDIS_URL", "").strip()
    if not url:
        return None
    if _REDIS_CLIENT is not None and _REDIS_CHECKED_URL == url:
        return _REDIS_CLIENT
    try:
        import redis
        client = redis.Redis.from_url(url, socket_connect_timeout=1.5, socket_timeout=1.5, decode_responses=True)
        client.ping()
        _REDIS_CLIENT = client
        _REDIS_CHECKED_URL = url
        return _REDIS_CLIENT
    except Exception as exc:
        logger.debug("Redis unavailable for MCP rate limiting (%s); using in-memory fallback", type(exc).__name__)
        _REDIS_CLIENT = None
        _REDIS_CHECKED_URL = url
        return None


def ping_redis():
    client = _get_redis()
    if client is None:
        return False
    try:
        return bool(client.ping())
    except Exception:
        return False


class MCPRateLimiter:
    """Per-identity rate limiter using Redis when available, else in-memory sliding window."""

    def __init__(self, read_limit=120, write_limit=20, window_seconds=60):
        self.read_limit = int(read_limit)
        self.write_limit = int(write_limit)
        self.window_seconds = int(window_seconds)
        self._lock = threading.Lock()
        self._hits = defaultdict(deque)

    def check(self, subject, *, is_mutation=False):
        limit = self.write_limit if is_mutation else self.read_limit
        bucket = f"mcp:rl:{'w' if is_mutation else 'r'}:{subject or 'anonymous'}"

        client = _get_redis()
        if client is not None:
            try:
                count = client.incr(bucket)
                if count == 1:
                    client.expire(bucket, self.window_seconds)
                return int(count) <= limit
            except Exception as exc:
                logger.debug("Redis rate limit error (%s); falling back to memory", type(exc).__name__)

        now = time.monotonic()
        with self._lock:
            q = self._hits[bucket]
            while q and (now - q[0]) > self.window_seconds:
                q.popleft()
            if len(q) >= limit:
                return False
            q.append(now)
            return True

    def clear(self):
        with self._lock:
            self._hits.clear()


rate_limiter = MCPRateLimiter()
