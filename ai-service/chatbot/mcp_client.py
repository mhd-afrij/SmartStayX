"""SmartStayX MCP Client using the official Model Context Protocol Python SDK."""
import asyncio
import json
import logging
import os
import sys
from contextlib import AsyncExitStack
from pathlib import Path

try:
    from mcp import ClientSession, StdioServerParameters
    from mcp.client.stdio import stdio_client
except ImportError:  # pragma: no cover - graceful fallback if mcp SDK is absent
    ClientSession = None
    StdioServerParameters = None
    stdio_client = None

logger = logging.getLogger("smartstayx.mcp_client")

DEFAULT_SERVER_PATH = str(Path(__file__).resolve().parent / "mcp_server.py")


class MCPClientError(RuntimeError):
    """Base error for MCP client transport, timeout, or protocol failures."""


class MCPServerUnavailableError(MCPClientError):
    """Raised when the MCP server cannot be started or disconnects."""


class MCPToolTimeoutError(MCPClientError):
    """Raised when an MCP tool invocation exceeds the configured timeout."""


class SmartStayXMCPClient:
    """Async MCP client for discovering and invoking SmartStayX Hotel MCP tools."""

    def __init__(self, server_script=DEFAULT_SERVER_PATH, python_executable=sys.executable, timeout=15.0):
        self.server_script = str(server_script)
        self.python_executable = python_executable
        self.timeout = float(timeout)
        self._exit_stack = None
        self._session = None
        self._tools_cache = {}

    async def __aenter__(self):
        await self.connect()
        return self

    async def __aexit__(self, exc_type, exc, tb):
        await self.close()

    async def connect(self):
        """Launch the MCP server over stdio and initialize the MCP session."""
        if stdio_client is None or ClientSession is None or StdioServerParameters is None:
            raise MCPServerUnavailableError("The 'mcp' Python package is not installed.")
        if not Path(self.server_script).exists():
            raise MCPServerUnavailableError(f"MCP server script not found: {self.server_script}")

        params = StdioServerParameters(
            command=self.python_executable,
            args=[self.server_script],
            env=dict(os.environ),
        )
        self._exit_stack = AsyncExitStack()
        try:
            read_stream, write_stream = await asyncio.wait_for(
                self._exit_stack.enter_async_context(stdio_client(params)),
                timeout=self.timeout,
            )
            self._session = await asyncio.wait_for(
                self._exit_stack.enter_async_context(ClientSession(read_stream, write_stream)),
                timeout=self.timeout,
            )
            await asyncio.wait_for(self._session.initialize(), timeout=self.timeout)
        except asyncio.TimeoutError as exc:
            await self.close()
            raise MCPToolTimeoutError("Timed out connecting to MCP server.") from exc
        except Exception as exc:
            await self.close()
            raise MCPServerUnavailableError(f"Failed to connect to MCP server: {type(exc).__name__}") from exc

    async def close(self):
        """Close the MCP session and stdio transport."""
        if self._exit_stack is not None:
            try:
                await self._exit_stack.aclose()
            except Exception:
                pass
            self._exit_stack = None
        self._session = None

    def _require_session(self):
        if self._session is None:
            raise MCPServerUnavailableError("MCP client is not connected.")
        return self._session

    async def discover_tools(self):
        """Discover available tools and cache their schemas."""
        session = self._require_session()
        try:
            result = await asyncio.wait_for(session.list_tools(), timeout=self.timeout)
        except asyncio.TimeoutError as exc:
            raise MCPToolTimeoutError("Timed out discovering MCP tools.") from exc
        except Exception as exc:
            raise MCPServerUnavailableError(f"MCP server disconnected during discovery: {type(exc).__name__}") from exc

        tools = []
        self._tools_cache = {}
        for t in result.tools:
            schema = getattr(t, "inputSchema", None) or getattr(t, "input_schema", None) or {}
            info = {
                "name": t.name,
                "description": t.description or "",
                "inputSchema": schema,
            }
            self._tools_cache[t.name] = info
            tools.append(info)
        return tools

    async def get_tool_schema(self, tool_name):
        """Return the JSON inputSchema for a specific tool."""
        if not self._tools_cache:
            await self.discover_tools()
        return self._tools_cache.get(tool_name)

    async def list_resources(self):
        """List MCP resources exposed by the server."""
        session = self._require_session()
        res = await asyncio.wait_for(session.list_resources(), timeout=self.timeout)
        return [{"uri": str(r.uri), "name": r.name} for r in res.resources]

    async def list_prompts(self):
        """List MCP prompts exposed by the server."""
        session = self._require_session()
        res = await asyncio.wait_for(session.list_prompts(), timeout=self.timeout)
        return [{"name": p.name, "description": p.description or ""} for p in res.prompts]

    async def call_tool(self, name, arguments=None, timeout=None):
        """Invoke an MCP tool and return structured JSON output."""
        session = self._require_session()
        effective_timeout = float(timeout if timeout is not None else self.timeout)
        try:
            result = await asyncio.wait_for(
                session.call_tool(name, arguments or {}),
                timeout=effective_timeout,
            )
        except asyncio.TimeoutError as exc:
            raise MCPToolTimeoutError(f"Tool '{name}' timed out after {effective_timeout}s.") from exc
        except Exception as exc:
            raise MCPServerUnavailableError(
                f"MCP server disconnected while calling '{name}': {type(exc).__name__}"
            ) from exc

        if getattr(result, "isError", False):
            text_err = self._extract_text(result) or "Tool execution failed."
            return {"ok": False, "error": {"code": "TOOL_ERROR", "message": text_err}}

        raw_text = self._extract_text(result)
        if not raw_text:
            return {"ok": False, "error": {"code": "INVALID_RESPONSE", "message": "Empty tool response."}}

        try:
            parsed = json.loads(raw_text)
        except json.JSONDecodeError:
            return {
                "ok": False,
                "error": {"code": "INVALID_RESPONSE", "message": "Tool returned non-JSON response."},
            }

        if not isinstance(parsed, dict):
            return {
                "ok": False,
                "error": {"code": "INVALID_RESPONSE", "message": "Tool response must be a JSON object."},
            }
        return parsed

    @staticmethod
    def _extract_text(result):
        parts = []
        for item in getattr(result, "content", []) or []:
            text = getattr(item, "text", None)
            if text:
                parts.append(text)
        return "\n".join(parts).strip()
