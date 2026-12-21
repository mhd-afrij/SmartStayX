"""Central MCP tool, resource, and prompt registry for SmartStayX."""
from dataclasses import dataclass
import inspect
from typing import Any, Callable, get_type_hints

from smartstayx_mcp.schemas.conversion import mcp_tool_to_llm_schema


@dataclass(frozen=True)
class ToolSpec:
    name: str
    fn: Callable[..., Any]
    group: str
    description: str
    auth_required: bool = False
    is_mutation: bool = False
    idempotent: bool = True
    allowed_roles: tuple[str, ...] = ()


@dataclass(frozen=True)
class ResourceSpec:
    uri: str
    name: str
    description: str
    fn: Callable[..., str]


@dataclass(frozen=True)
class PromptSpec:
    name: str
    description: str
    fn: Callable[..., str]


_PY_TO_JSON = {
    str: "string",
    int: "integer",
    float: "number",
    bool: "boolean",
    list: "array",
    dict: "object",
}


def _build_input_schema(fn: Callable[..., Any]) -> dict[str, Any]:
    sig = inspect.signature(fn)
    try:
        hints = get_type_hints(fn)
    except Exception:
        hints = {}
    props = {}
    required = []
    for pname, param in sig.parameters.items():
        ann = hints.get(pname, param.annotation)
        json_type = _PY_TO_JSON.get(ann, "string")
        props[pname] = {"type": json_type}
        if param.default is inspect.Parameter.empty:
            required.append(pname)
    return {"type": "object", "properties": props, "required": required}


class MCPRegistry:
    """Authoritative registry of all SmartStayX MCP tools, resources, and prompts."""

    def __init__(self):
        self.tools: dict[str, ToolSpec] = {}
        self.resources: dict[str, ResourceSpec] = {}
        self.prompts: dict[str, PromptSpec] = {}

    def register_tool(
        self,
        fn: Callable[..., Any],
        *,
        group: str,
        auth_required: bool = False,
        is_mutation: bool = False,
        idempotent: bool = True,
        allowed_roles: tuple[str, ...] = (),
        name: str | None = None,
    ):
        tool_name = name or fn.__name__
        spec = ToolSpec(
            name=tool_name,
            fn=fn,
            group=group,
            description=(fn.__doc__ or "").strip(),
            auth_required=auth_required,
            is_mutation=is_mutation,
            idempotent=idempotent,
            allowed_roles=allowed_roles,
        )
        self.tools[tool_name] = spec
        return fn

    def register_resource(self, uri: str, fn: Callable[..., str], *, name: str | None = None):
        spec = ResourceSpec(
            uri=uri,
            name=name or fn.__name__,
            description=(fn.__doc__ or "").strip(),
            fn=fn,
        )
        self.resources[uri] = spec
        return fn

    def register_prompt(self, fn: Callable[..., str], *, name: str | None = None):
        prompt_name = name or fn.__name__
        spec = PromptSpec(
            name=prompt_name,
            description=(fn.__doc__ or "").strip(),
            fn=fn,
        )
        self.prompts[prompt_name] = spec
        return fn

    def bind_to_mcp(self, mcp_server):
        """Register all tools, resources, and prompts on an MCPServer/FastMCP instance."""
        for spec in self.tools.values():
            mcp_server.add_tool(spec.fn, name=spec.name, description=spec.description)
        for spec in self.resources.values():
            mcp_server.resource(spec.uri, name=spec.name, description=spec.description)(spec.fn)
        for spec in self.prompts.values():
            mcp_server.prompt(name=spec.name, description=spec.description)(spec.fn)

    def get_tool_descriptors(self) -> list[dict[str, Any]]:
        return [
            {
                "name": spec.name,
                "group": spec.group,
                "description": spec.description,
                "auth_required": spec.auth_required,
                "is_mutation": spec.is_mutation,
                "idempotent": spec.idempotent,
                "inputSchema": _build_input_schema(spec.fn),
            }
            for spec in self.tools.values()
        ]

    def get_llm_tools(self) -> list[dict[str, Any]]:
        return [mcp_tool_to_llm_schema(d) for d in self.get_tool_descriptors()]

    def auth_injected_tool_names(self) -> set[str]:
        return {spec.name for spec in self.tools.values() if spec.auth_required}

    def non_idempotent_tool_names(self) -> set[str]:
        return {spec.name for spec in self.tools.values() if not spec.idempotent}
