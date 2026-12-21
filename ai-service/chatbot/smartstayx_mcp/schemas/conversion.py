"""Schema conversion and argument validation utilities for SmartStayX MCP."""
from typing import Any

HIDDEN_LLM_PARAMS = {"auth_token"}


def mcp_tool_to_llm_schema(tool_info: dict[str, Any]) -> dict[str, Any]:
    """Convert an MCP tool descriptor into OpenAI/OpenRouter function-calling schema."""
    raw_schema = dict(tool_info.get("inputSchema") or {"type": "object", "properties": {}})
    props = dict(raw_schema.get("properties") or {})
    required = list(raw_schema.get("required") or [])

    for hidden in HIDDEN_LLM_PARAMS:
        props.pop(hidden, None)
        if hidden in required:
            required.remove(hidden)

    schema = dict(raw_schema)
    schema["type"] = schema.get("type", "object")
    schema["properties"] = props
    schema["required"] = required

    return {
        "type": "function",
        "function": {
            "name": tool_info["name"],
            "description": tool_info.get("description", ""),
            "parameters": schema,
        },
    }


def validate_tool_arguments(tool_schema: dict[str, Any], arguments: dict[str, Any]) -> tuple[bool, str | None]:
    """Validate tool call arguments against required fields and basic JSON Schema types."""
    if not isinstance(arguments, dict):
        return False, "Tool arguments must be a JSON object."

    params = tool_schema.get("inputSchema") or {}
    props = params.get("properties") or {}
    required = params.get("required") or []

    for req_key in required:
        if req_key in HIDDEN_LLM_PARAMS:
            continue
        if req_key not in arguments or arguments[req_key] is None or arguments[req_key] == "":
            return False, f"Missing required argument: {req_key}"

    type_map = {
        "string": str,
        "integer": int,
        "number": (int, float),
        "boolean": bool,
        "array": list,
        "object": dict,
    }
    for key, val in arguments.items():
        if val is None or key not in props:
            continue
        expected = props[key].get("type")
        if expected in type_map:
            if expected == "integer" and isinstance(val, bool):
                return False, f"Argument '{key}' must be an integer."
            if expected == "number" and isinstance(val, bool):
                return False, f"Argument '{key}' must be a number."
            if not isinstance(val, type_map[expected]):
                return False, f"Argument '{key}' must be of type {expected}."
    return True, None
