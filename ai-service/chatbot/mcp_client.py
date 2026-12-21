"""Backward-compatible shim for SmartStayX MCP Client."""
from smartstayx_mcp.client import (  # noqa: F401
    DEFAULT_SERVER_PATH,
    MCPClientError,
    MCPServerUnavailableError,
    MCPToolTimeoutError,
    SmartStayXMCPClient,
)
