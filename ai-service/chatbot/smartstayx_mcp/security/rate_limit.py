"""Per-identity sliding-window rate limiter for MCP tool invocations."""
from collections import defaultdict, deque
import threading
import time


class MCPRateLimiter:
    """Thread-safe sliding window rate limiter keyed by user/IP and tool tier."""

    def __init__(self, read_limit=120, write_limit=20, window_seconds=60):
        self.read_limit = int(read_limit)
        self.write_limit = int(write_limit)
        self.window_seconds = float(window_seconds)
        self._lock = threading.Lock()
        self._hits = defaultdict(deque)

    def check(self, subject, *, is_mutation=False):
        limit = self.write_limit if is_mutation else self.read_limit
        bucket = f"{'w' if is_mutation else 'r'}:{subject or 'anonymous'}"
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
