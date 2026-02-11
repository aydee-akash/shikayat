from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import Column, DateTime
from sqlmodel import Field, SQLModel


class Complaint(SQLModel, table=True):
    __tablename__ = "complaints"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    tracking_number: str = Field(index=True, unique=True, max_length=20)
    user_id: uuid.UUID = Field(foreign_key="users.id", index=True)
    category_id: uuid.UUID | None = Field(default=None, foreign_key="categories.id")
    assigned_officer_id: uuid.UUID | None = Field(default=None, foreign_key="officers.id", index=True)
    title: str = Field(max_length=200)
    description: str = Field(default="")
    raw_transcript: str = Field(default="")
    language_detected: str = Field(default="hi", max_length=10)
    status: str = Field(default="registered", max_length=20, index=True)
    # registered, assigned, in_progress, resolved, closed, rejected
    priority: str = Field(default="medium", max_length=10)
    # low, medium, high, critical
    location_lat: float | None = None
    location_lng: float | None = None
    location_address: str = Field(default="")
    created_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        sa_column=Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)),
    )
    updated_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        sa_column=Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)),
    )
    resolved_at: datetime | None = Field(
        default=None, sa_column=Column(DateTime(timezone=True), nullable=True)
    )


class ComplaintPhase(SQLModel, table=True):
    __tablename__ = "complaint_phases"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    complaint_id: uuid.UUID = Field(foreign_key="complaints.id", index=True)
    officer_id: uuid.UUID = Field(foreign_key="officers.id")
    phase_number: int
    title: str = Field(max_length=200)
    description: str = Field(default="")
    status: str = Field(default="in_progress", max_length=20)  # in_progress, completed
    created_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        sa_column=Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)),
    )
