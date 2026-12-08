"""Per-request values shared with tools.

A ContextVar keeps the caller's Clerk token task-local, so two simultaneous chats
can never see each other's credentials. The token is never logged or persisted.
"""

from __future__ import annotations

from contextvars import ContextVar

auth_token: ContextVar[str | None] = ContextVar("auth_token", default=None)
