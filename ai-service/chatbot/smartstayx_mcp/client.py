"""SmartStayX MCP Client supporting STDIO and Streamable HTTP transports."""
import asyncio
from contextlib import AsyncExitStack
import json
import logging
import os
from pathlib import Path
import sys

try:
    from mcp import ClientSession, StdioServerParameters
    from mcp.client.stdio import stdio_client
except ImportError:  # pragma: no cover
    ClientSession = None
    StdioServerParameters = None
    stdio_client = None

try:
    from mcp.client.streamable_http import streamable_http_client
except ImportError:  # pragma: no cover
    streamable_http_client = None

from smartstayx_mcp.schemas import mcp_tool_to_llm_schema, validate_tool_arguments

logger = logging.getLogger("smartstayx.mcp.client")

DEFAULT_SERVER_PATH = str(Path(__file__).resolve().parent / "server.py")


class MCPClientError(RuntimeError):
    """Base error for MCP client transport, timeout, or protocol failures."""


class MCPServerUnavailableError(MCPClientError):
    """Raised when the MCP server cannot be started or disconnects."""


class MCPToolTimeoutError(MCPClientError):
    """Raised when an MCP tool invocation exceeds the configured timeout."""


class SmartStayXMCPClient:
    """Async MCP client for discovering and invoking SmartStayX MCP tools, resources, and prompts."""

    def __init__(
        self,
        server_script=DEFAULT_SERVER_PATH,
        python_executable=sys.executable,
        timeout=15.0,
        transport="stdio",
        http_url=None,
        http_headers=None,
    ):
        self.server_script = str(server_script)
        self.python_executable = python_executable
        self.timeout = float(timeout)
        self.transport = str(transport or "stdio").lower()
        self.http_url = http_url or os.getenv("MCP_HTTP_URL", "http://127.0.0.1:8100/mcp")
        self.http_headers = dict(http_headers or {})
        self._exit_stack = None
        self._session = None
        self._tools_cache = {}

    async def __aenter__(self):
        await self.connect()
        return self

    async def __aexit__(self, exc_type, exc, tb):
        await self.close()

    async def connect(self):
        """Launch or connect to the MCP server over STDIO or Streamable HTTP."""
        if ClientSession is None:
            raise MCPServerUnavailableError("The 'mcp' Python package is not installed.")

        self._exit_stack = AsyncExitStack()
        try:
            if self.transport in ("streamable-http", "streamable_http", "http"):
                if streamable_http_client is None:
                    raise MCPServerUnavailableError("Streamable HTTP client transport is unavailable.")
                http_client = None
                if self.http_headers:
                    try:
                        import httpx2 as _httpx
                    except ImportError:
                        import httpx as _httpx
                    http_client = await self._exit_stack.enter_async_context(
                        _httpx.AsyncClient(headers=self.http_headers)
                    )
                streams = await asyncio.wait_for(
                    self._exit_stack.enter_async_context(
                        streamable_http_client(self.http_url, http_client=http_client)
                    ),
                    timeout=self.timeout,
                )
                read_stream, write_stream = streams[0], streams[1]
            else:
                if stdio_client is None or StdioServerParameters is None:
                    raise MCPServerUnavailableError("STDIO MCP transport is unavailable.")
                if not Path(self.server_script).exists():
                    raise MCPServerUnavailableError(f"MCP server script not found: {self.server_script}")
                params = StdioServerParameters(
                    command=self.python_executable,
                    args=[self.server_script],
                    env=dict(os.environ),
                )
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
        except MCPClientError:
            await self.close()
            raise
        except Exception as exc:
            await self.close()
            raise MCPServerUnavailableError(f"Failed to connect to MCP server: {type(exc).__name__}") from exc

    async def close(self):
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

    async def get_llm_tools(self):
        tools = await self.discover_tools()
        return [mcp_tool_to_llm_schema(t) for t in tools]

    async def get_tool_schema(self, tool_name):
        if not self._tools_cache:
            await self.discover_tools()
        return self._tools_cache.get(tool_name)

    async def list_resources(self):
        session = self._require_session()
        res = await asyncio.wait_for(session.list_resources(), timeout=self.timeout)
        return [{"uri": str(r.uri), "name": r.name} for r in res.resources]

    async def read_resource(self, uri):
        session = self._require_session()
        return await asyncio.wait_for(session.read_resource(uri), timeout=self.timeout)

    async def list_prompts(self):
        session = self._require_session()
        res = await asyncio.wait_for(session.list_prompts(), timeout=self.timeout)
        return [{"name": p.name, "description": p.description or ""} for p in res.prompts]

    async def get_prompt(self, name, arguments=None):
        session = self._require_session()
        return await asyncio.wait_for(session.get_prompt(name, arguments or {}), timeout=self.timeout)

    async def call_tool(self, name, arguments=None, timeout=None, *, auth_token=None, retry_on_disconnect=False):
        session = self._require_session()
        args = dict(arguments or {})
        schema = self._tools_cache.get(name)
        if schema is not None:
            valid, val_err = validate_tool_arguments(schema, args)
            if not valid:
                return {"ok": False, "error": {"code": "VALIDATION_ERROR", "message": val_err}}
            props = (schema.get("inputSchema") or {}).get("properties") or {}
            if auth_token and "auth_token" in props and "auth_token" not in args:
                args["auth_token"] = auth_token

        effective_timeout = float(timeout if timeout is not None else self.timeout)
        try:
            result = await asyncio.wait_for(
                session.call_tool(name, args),
                timeout=effective_timeout,
            )
        except asyncio.TimeoutError as exc:
            raise MCPToolTimeoutError(f"Tool '{name}' timed out after {effective_timeout}s.") from exc
        except asyncio.CancelledError as exc:
            raise MCPToolTimeoutError(f"Tool '{name}' was cancelled.") from exc
        except Exception as exc:
            if retry_on_disconnect:
                logger.warning("MCP disconnect on idempotent tool '%s'; reconnecting once", name)
                await self.close()
                await self.connect()
                session = self._require_session()
                result = await asyncio.wait_for(session.call_tool(name, args), timeout=effective_timeout)
            else:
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
