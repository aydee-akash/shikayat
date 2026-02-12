from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel


class ComplaintCreate(BaseModel):
    title: str
    description: str = ""
    category_id: uuid.UUID | None = None
    assigned_officer_id: uuid.UUID | None = None
    language_detected: str = "hi"
    priority: str = "medium"
    location_lat: float | None = None
    location_lng: float | None = None
    location_address: str = ""
    raw_transcript: str = ""


class ComplaintResponse(BaseModel):
    id: uuid.UUID
    tracking_number: str
    user_id: uuid.UUID
    category_id: uuid.UUID | None
    assigned_officer_id: uuid.UUID | None
    title: str
    description: str
    language_detected: str
    status: str
    priority: str
    location_lat: float | None
    location_lng: float | None
    location_address: str
    created_at: datetime
    updated_at: datetime
    resolved_at: datetime | None


class PhaseCreate(BaseModel):
    title: str
    description: str = ""


class PhaseResponse(BaseModel):
    id: uuid.UUID
    complaint_id: uuid.UUID
    officer_id: uuid.UUID
    phase_number: int
    title: str
    description: str
    status: str
    created_at: datetime


class StatusUpdate(BaseModel):
    status: str
    reason: str = ""


class OfficerComplaintListItem(BaseModel):
    id: uuid.UUID
    tracking_number: str
    title: str
    status: str
    priority: str
    location_address: str
    created_at: datetime
    citizen_name: str
    category_name: str
    phase_count: int


class OfficerComplaintDetail(BaseModel):
    id: uuid.UUID
    tracking_number: str
    user_id: uuid.UUID
    category_id: uuid.UUID | None
    assigned_officer_id: uuid.UUID | None
    title: str
    description: str
    raw_transcript: str
    language_detected: str
    status: str
    priority: str
    location_lat: float | None
    location_lng: float | None
    location_address: str
    created_at: datetime
    updated_at: datetime
    resolved_at: datetime | None
    citizen_name: str
    citizen_phone: str
    category_name: str
    phases: list[PhaseResponse]
