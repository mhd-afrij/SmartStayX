"""MCPServer adapter over centralized app.tools (no duplicate HTTP clients or tool logic)."""

from __future__ import annotations

import functools
import inspect
import logging
import os
import sys
from typing import Any, Callable

from mcp.server.mcpserver import MCPServer

from app.tools import HOTEL_TOOLS
from app.tools.context import auth_token

PUBLIC_TOOL_NAMES: frozenset[str] = frozenset(
    {
        "search_hotels",
        "get_hotel_details",
        "check_room_availability",
        "calculate_booking_price",
        "get_hotel_policies",
        "search_hotel_knowledge",
    }
)

GUEST_AUTH_TOOL_NAMES: frozenset[str] = frozenset(
    {
        "generate_trip_plan",
        "get_guest_bookings",
        "get_booking_status",
        "request_hotel_service",
    }
)


def configure_stdio_logging() -> None:
    """Route all Python logging to stderr so stdout remains pure JSON-RPC for STDIO MCP."""
    root = logging.getLogger()
    for handler in list(root.handlers):
        if isinstance(handler, logging.StreamHandler) and getattr(handler, "stream", None) is sys.stdout:
            root.removeHandler(handler)
    if not any(isinstance(h, logging.StreamHandler) for h in root.handlers):
        handler = logging.StreamHandler(sys.stderr)
        handler.setFormatter(logging.Formatter("%(levelname)s %(name)s: %(message)s"))
        root.addHandler(handler)
    root.setLevel(logging.INFO)


def _extract_bearer_token(mcp: MCPServer) -> str | None:
    """Extract per-request Bearer token when running over an HTTP-backed MCP transport."""
    try:
        ctx = mcp.get_context()
        req = getattr(getattr(ctx, "request_context", None), "request", None)
        headers = getattr(req, "headers", None)
        if not headers:
            return None
        auth_header = headers.get("authorization") or headers.get("Authorization") or ""
        if isinstance(auth_header, str) and auth_header.lower().startswith("bearer "):
            token = auth_header[7:].strip()
            return token or None
    except Exception:  # noqa: BLE001 - outside an HTTP request context (e.g., STDIO or direct call)
        return None
    return None


def _has_http_request_context(mcp: MCPServer) -> bool:
    try:
        ctx = mcp.get_context()
        req = getattr(getattr(ctx, "request_context", None), "request", None)
        return req is not None and getattr(req, "headers", None) is not None
    except Exception:  # noqa: BLE001
        return False


def _resolve_mcp_auth_token(mcp: MCPServer) -> str | None:
    """Resolve request-scoped guest JWT without sharing mutable global state."""
    existing = auth_token.get()
    if existing:
        return existing
    if _has_http_request_context(mcp):
        return _extract_bearer_token(mcp)
    env_token = os.environ.get("SMARTSTAYX_GUEST_TOKEN", "").strip()
    return env_token or None


def _wrap_tool_with_auth_scope(fn: Callable[..., Any], mcp: MCPServer, tool_name: str = "") -> Callable[..., Any]:
    """Bind auth_token strictly to the current async task / tool call and reset on exit."""
    requires_auth = tool_name in GUEST_AUTH_TOOL_NAMES

    if inspect.iscoroutinefunction(fn):

        @functools.wraps(fn)
        async def _async_wrapper(*args: Any, **kwargs: Any) -> Any:
            token = _resolve_mcp_auth_token(mcp)
            if requires_auth and not token:
                from app.tools.common import tool_error

                return tool_error("Authentication required. Please sign in to SmartStayX to use this tool.")
            handle = auth_token.set(token)
            try:
                return await fn(*args, **kwargs)
            finally:
                auth_token.reset(handle)

        return _async_wrapper

    @functools.wraps(fn)
    def _sync_wrapper(*args: Any, **kwargs: Any) -> Any:
        token = _resolve_mcp_auth_token(mcp)
        if requires_auth and not token:
            from app.tools.common import tool_error

            return tool_error("Authentication required. Please sign in to SmartStayX to use this tool.")
        handle = auth_token.set(token)
        try:
            return fn(*args, **kwargs)
        finally:
            auth_token.reset(handle)

    return _sync_wrapper


def create_mcp_server() -> MCPServer:
    """Build an MCPServer exposing the verified SmartStayX tools."""
    mcp = MCPServer("SmartStayX-AI", log_level="WARNING")
    for lc_tool in HOTEL_TOOLS:
        fn = getattr(lc_tool, "coroutine", None) or getattr(lc_tool, "func", None)
        if fn is None:
            continue
        wrapped = _wrap_tool_with_auth_scope(fn, mcp, tool_name=lc_tool.name)
        mcp.tool(name=lc_tool.name, description=lc_tool.description)(wrapped)
    return mcp


if __name__ == "__main__":
    configure_stdio_logging()
    create_mcp_server().run()
