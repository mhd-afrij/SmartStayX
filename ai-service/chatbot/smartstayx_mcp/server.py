"""SmartStayX Hotel MCP Server (STDIO and authenticated Streamable HTTP)."""
import logging
import os
from pathlib import Path
import sys

CHATBOT_DIR = str(Path(__file__).resolve().parent.parent)
if CHATBOT_DIR not in sys.path:
    sys.path.insert(0, CHATBOT_DIR)

from dotenv import load_dotenv

try:
    from mcp.server.mcpserver import MCPServer
except ImportError:  # pragma: no cover - fallback for mcp 1.x
    from mcp.server.fastmcp import FastMCP as MCPServer

from smartstayx_mcp.prompts import register_all_prompts
from smartstayx_mcp.registry import MCPRegistry
from smartstayx_mcp.resources import register_all_resources
from smartstayx_mcp.tools import register_all_tools

load_dotenv()

logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
logger = logging.getLogger("smartstayx.mcp.server")

registry = MCPRegistry()
register_all_tools(registry)
register_all_resources(registry)
register_all_prompts(registry)

mcp = MCPServer("SmartStayX-Hotel-MCP")
registry.bind_to_mcp(mcp)


def create_streamable_http_app():
    """Return an ASGI Streamable HTTP app guarded by MCP_HTTP_AUTH_TOKEN when configured."""
    app = mcp.streamable_http_app()
    expected_secret = os.getenv("MCP_HTTP_AUTH_TOKEN", "").strip()
    if not expected_secret:
        return app

    async def auth_middleware(scope, receive, send):
        if scope.get("type") == "http":
            headers = {k.decode("latin1").lower(): v.decode("latin1") for k, v in scope.get("headers", [])}
            auth = headers.get("authorization", "")
            if auth != f"Bearer {expected_secret}":
                body = b'{"error":"Unauthorized MCP HTTP transport access"}'
                await send({
                    "type": "http.response.start",
                    "status": 401,
                    "headers": [(b"content-type", b"application/json"), (b"content-length", str(len(body)).encode())],
                })
                await send({"type": "http.response.body", "body": body})
                return
        await app(scope, receive, send)

    return auth_middleware


def main():
    transport = os.getenv("MCP_TRANSPORT", "stdio").strip().lower()
    if transport in ("streamable-http", "streamable_http", "http"):
        import uvicorn
        host = os.getenv("MCP_HTTP_HOST", "127.0.0.1")
        port = int(os.getenv("MCP_HTTP_PORT", "8100"))
        logger.info("Starting SmartStayX MCP Server on Streamable HTTP %s:%s", host, port)
        uvicorn.run(create_streamable_http_app(), host=host, port=port)
    else:
        mcp.run(transport="stdio")


if __name__ == "__main__":
    main()
