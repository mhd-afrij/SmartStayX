"""MCPServer adapter over centralized app.tools (no duplicate HTTP clients or tool logic)."""

from __future__ import annotations

from mcp.server.mcpserver import MCPServer

from app.tools import HOTEL_TOOLS


def create_mcp_server() -> MCPServer:
    """Build an MCPServer exposing the verified SmartStayX tools."""
    mcp = MCPServer("SmartStayX-AI")
    for lc_tool in HOTEL_TOOLS:
        fn = getattr(lc_tool, "coroutine", None) or getattr(lc_tool, "func", None)
        if fn is None:
            continue
        mcp.tool(name=lc_tool.name, description=lc_tool.description)(fn)
    return mcp


if __name__ == "__main__":
    create_mcp_server().run()
