"""Regression tests for chat_store user_id forwarding and tenant isolation."""

from __future__ import annotations

from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.agents.hotel_agent import run_agent
from app.schemas.chat import ChatRequest


@pytest.mark.asyncio
async def test_run_agent_forwards_user_id_to_chat_store():
    request = ChatRequest(
        message="What time is check-in?",
        conversation_id="conv_123",
        user_id="user_tenant_a",
        locale="en",
    )

    fake_agent = MagicMock()
    fake_agent.ainvoke = AsyncMock(
        return_value={"messages": [MagicMock(content="Check-in is at 15:00.")]}
    )

    with (
        patch("app.agents.hotel_agent.load_conversation_history", return_value=[]) as mock_load,
        patch("app.agents.hotel_agent.save_conversation_turn") as mock_save,
    ):
        answer = await run_agent(request, agent=fake_agent)

    assert answer == "Check-in is at 15:00."
    mock_load.assert_called_once_with("conv_123", user_id="user_tenant_a")
    mock_save.assert_called_once_with(
        "conv_123",
        user_message="What time is check-in?",
        assistant_reply="Check-in is at 15:00.",
        user_id="user_tenant_a",
        locale="en",
    )
