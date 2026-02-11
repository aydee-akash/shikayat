from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import Column, DateTime
from sqlalchemy.dialects.postgresql import JSONB
from sqlmodel import Field, SQLModel


class ConversationEvent(SQLModel, table=True):
    __tablename__ = "conversation_events"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    session_id: uuid.UUID = Field(index=True)
    complaint_id: uuid.UUID | None = Field(default=None, foreign_key="complaints.id")
    event_type: str = Field(max_length=30)
    # user_message, agent_message, tool_call, tool_result, state_change
    agent_state: str = Field(default="", max_length=30)
    payload: dict[str, Any] = Field(default_factory=dict, sa_column=Column(JSONB))
    created_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        sa_column=Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)),
    )
