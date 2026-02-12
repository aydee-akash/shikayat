from __future__ import annotations

"""Schemas for media attachment responses."""

import uuid
from datetime import datetime

from pydantic import BaseModel


class MediaAttachmentResponse(BaseModel):
    id: uuid.UUID
    complaint_id: uuid.UUID | None
    uploaded_by_type: str
    file_type: str
    mime_type: str
    url: str  # presigned URL
    created_at: datetime
