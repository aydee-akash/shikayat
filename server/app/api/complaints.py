from __future__ import annotations

import random
import string
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import func, select

from app.core.database import get_session
from app.core.security import decode_token
from app.deps import get_current_officer, get_current_user
from app.models.complaint import Complaint, ComplaintPhase
from app.models.officer import Officer
from app.models.user import User
from app.schemas.complaint import (
    ComplaintCreate,
    ComplaintResponse,
    PhaseCreate,
    PhaseResponse,
    StatusUpdate,
)

router = APIRouter(prefix="/complaints", tags=["complaints"])

VALID_STATUSES = {"registered", "assigned", "in_progress", "resolved", "closed", "rejected"}


def generate_tracking_number() -> str:
    suffix = "".join(random.choices(string.digits, k=5))
    return f"SHK-2026-{suffix}"


@router.post("", response_model=ComplaintResponse, status_code=status.HTTP_201_CREATED)
async def create_complaint(
    req: ComplaintCreate,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    complaint = Complaint(
        tracking_number=generate_tracking_number(),
        user_id=user.id,
        title=req.title,
        description=req.description,
        category_id=req.category_id,
        assigned_officer_id=req.assigned_officer_id,
        language_detected=req.language_detected,
        priority=req.priority,
        location_lat=req.location_lat,
        location_lng=req.location_lng,
        location_address=req.location_address,
        raw_transcript=req.raw_transcript,
        status="assigned" if req.assigned_officer_id else "registered",
    )
    session.add(complaint)
    await session.commit()
    await session.refresh(complaint)
    return complaint


@router.get("", response_model=list[ComplaintResponse])
async def list_complaints(
    status_filter: str | None = Query(None, alias="status"),
    limit: int = Query(20, le=100),
    offset: int = Query(0, ge=0),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    stmt = select(Complaint).where(Complaint.user_id == user.id)
    if status_filter:
        stmt = stmt.where(Complaint.status == status_filter)
    stmt = stmt.order_by(Complaint.created_at.desc()).offset(offset).limit(limit)
    result = await session.execute(stmt)
    return result.scalars().all()


@router.get("/{complaint_id}", response_model=ComplaintResponse)
async def get_complaint(
    complaint_id: uuid.UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    complaint = await session.get(Complaint, complaint_id)
    if not complaint or complaint.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Complaint not found")
    return complaint


@router.patch("/{complaint_id}/status")
async def update_complaint_status(
    complaint_id: uuid.UUID,
    req: StatusUpdate,
    officer: Officer = Depends(get_current_officer),
    session: AsyncSession = Depends(get_session),
):
    if req.status not in VALID_STATUSES:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of: {VALID_STATUSES}")

    complaint = await session.get(Complaint, complaint_id)
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")
    if complaint.assigned_officer_id != officer.id:
        raise HTTPException(status_code=403, detail="Not assigned to you")

    complaint.status = req.status
    complaint.updated_at = datetime.now(timezone.utc)
    if req.status == "resolved":
        complaint.resolved_at = datetime.now(timezone.utc)

    session.add(complaint)
    await session.commit()
    await session.refresh(complaint)

    # Real-time notification to citizen
    from app.services.notification_service import notify_complaint_update
    await notify_complaint_update(
        complaint_id=str(complaint.id),
        citizen_user_id=str(complaint.user_id),
        officer_id=str(officer.id),
        update_type="status_change",
        data={"new_status": complaint.status, "reason": req.reason, "officer_name": officer.name},
    )

    return {"status": "updated", "complaint_id": str(complaint.id), "new_status": complaint.status}


@router.post("/{complaint_id}/phases", response_model=PhaseResponse, status_code=201)
async def add_phase(
    complaint_id: uuid.UUID,
    req: PhaseCreate,
    officer: Officer = Depends(get_current_officer),
    session: AsyncSession = Depends(get_session),
):
    complaint = await session.get(Complaint, complaint_id)
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")
    if complaint.assigned_officer_id != officer.id:
        raise HTTPException(status_code=403, detail="Not assigned to you")

    # Get next phase number
    stmt = select(func.count()).where(ComplaintPhase.complaint_id == complaint_id)
    result = await session.execute(stmt)
    count = result.scalar_one()

    phase = ComplaintPhase(
        complaint_id=complaint_id,
        officer_id=officer.id,
        phase_number=count + 1,
        title=req.title,
        description=req.description,
    )
    session.add(phase)

    # Update complaint status
    complaint.status = "in_progress"
    complaint.updated_at = datetime.now(timezone.utc)
    session.add(complaint)

    await session.commit()
    await session.refresh(phase)

    # Real-time notification to citizen
    from app.services.notification_service import notify_complaint_update
    await notify_complaint_update(
        complaint_id=str(complaint.id),
        citizen_user_id=str(complaint.user_id),
        officer_id=str(officer.id),
        update_type="phase_added",
        data={
            "phase_number": phase.phase_number,
            "phase_title": phase.title,
            "phase_description": phase.description,
            "officer_name": officer.name,
        },
    )

    return phase


security = HTTPBearer()


@router.get("/{complaint_id}/phases", response_model=list[PhaseResponse])
async def list_phases(
    complaint_id: uuid.UUID,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    session: AsyncSession = Depends(get_session),
):
    payload = decode_token(credentials.credentials)
    if not payload or payload.get("type") != "access":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")

    user_type = payload.get("user_type")
    user_id = payload.get("sub")

    complaint = await session.get(Complaint, complaint_id)
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    if user_type == "citizen":
        if str(complaint.user_id) != user_id:
            raise HTTPException(status_code=404, detail="Complaint not found")
    elif user_type == "officer":
        if complaint.assigned_officer_id is not None and str(complaint.assigned_officer_id) != user_id:
            raise HTTPException(status_code=403, detail="Not authorised to view this complaint")
    else:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")

    stmt = (
        select(ComplaintPhase)
        .where(ComplaintPhase.complaint_id == complaint_id)
        .order_by(ComplaintPhase.phase_number)
    )
    result = await session.execute(stmt)
    return result.scalars().all()
