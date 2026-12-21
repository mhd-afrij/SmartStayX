"""RAG knowledge search tool backed by app.services.rag."""

from __future__ import annotations

from langchain_core.tools import tool
from pydantic import BaseModel, Field

from app.services.rag import format_rag_context, retrieve_knowledge
from app.tools.common import tool_error, tool_ok


class KnowledgeQuery(BaseModel):
    query: str = Field(min_length=2, max_length=200, description="Policy, pricing, or property question")
    hotel_id: str = Field(default="", max_length=64, description="Optional hotel ID to scope results")


@tool(args_schema=KnowledgeQuery)
async def search_hotel_knowledge(query: str, hotel_id: str = "") -> str:
    """Search verified SmartStayX hotel policies, check-in rules, and pricing guidelines."""
    try:
        chunks = retrieve_knowledge(query, hotel_id=hotel_id.strip() or None)
        return tool_ok({"matches": format_rag_context(chunks)})
    except Exception:  # noqa: BLE001
        return tool_error("Knowledge search is unavailable right now.")
