from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import Column, DateTime
from sqlmodel import Field, SQLModel


class MediaAttachment(SQLModel, table=True):
    __tablename__ = "media_attachments"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    complaint_id: uuid.UUID | None = Field(default=None, foreign_key="complaints.id", index=True, nullable=True)
    session_id: str | None = Field(default=None, max_length=50, index=True)
    uploaded_by_type: str = Field(max_length=10)  # "citizen" or "officer"
    uploaded_by_id: uuid.UUID
    file_key: str = Field(max_length=500)  # S3 object key
    file_type: str = Field(max_length=20)  # "image", "audio", "document"
    mime_type: str = Field(max_length=100)
    created_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        sa_column=Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)),
    )
