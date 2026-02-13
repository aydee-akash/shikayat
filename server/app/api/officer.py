from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import and_, or_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import func, select

from app.core.database import get_session
from app.deps import get_current_officer
from app.models.category import Category
from app.models.complaint import Complaint, ComplaintPhase
from app.models.locality import Locality
from app.models.officer import Officer
from app.models.user import User
from app.schemas.complaint import (
    OfficerComplaintDetail,
    OfficerComplaintListItem,
    PhaseResponse,
)

router = APIRouter(prefix="/officer", tags=["officer"])


# ---------------------------------------------------------------------------
# GET /officer/complaints
# ---------------------------------------------------------------------------
@router.get("/complaints", response_model=list[OfficerComplaintListItem])
async def list_officer_complaints(
    status_filter: str | None = Query(None, alias="status"),
    limit: int = Query(20, le=100),
    offset: int = Query(0, ge=0),
    officer: Officer = Depends(get_current_officer),
    session: AsyncSession = Depends(get_session),
):
    # Subquery for phase count
    phase_count_sq = (
        select(
            ComplaintPhase.complaint_id,
            func.count().label("phase_count"),
        )
        .group_by(ComplaintPhase.complaint_id)
        .subquery()
    )

    stmt = (
        select(
            Complaint.id,
            Complaint.tracking_number,
            Complaint.title,
            Complaint.status,
            Complaint.priority,
            Complaint.location_address,
            Complaint.created_at,
            User.name.label("citizen_name"),
            Category.name.label("category_name"),
            func.coalesce(phase_count_sq.c.phase_count, 0).label("phase_count"),
        )
        .join(User, Complaint.user_id == User.id)
        .outerjoin(Category, Complaint.category_id == Category.id)
        .outerjoin(phase_count_sq, Complaint.id == phase_count_sq.c.complaint_id)
        .where(
            or_(
                Complaint.assigned_officer_id == officer.id,
                and_(
                    Complaint.status == "registered",
                    Category.responsible_role == officer.role,
                ),
            )
        )
    )

    if status_filter:
        stmt = stmt.where(Complaint.status == status_filter)

    stmt = stmt.order_by(Complaint.created_at.desc()).offset(offset).limit(limit)
    result = await session.execute(stmt)
    rows = result.all()

    return [
        OfficerComplaintListItem(
            id=row.id,
            tracking_number=row.tracking_number,
            title=row.title,
            status=row.status,
            priority=row.priority,
            location_address=row.location_address,
            created_at=row.created_at,
            citizen_name=row.citizen_name or "",
            category_name=row.category_name or "",
            phase_count=row.phase_count,
        )
        for row in rows
    ]


# ---------------------------------------------------------------------------
# GET /officer/complaints/{complaint_id}
# ---------------------------------------------------------------------------
@router.get("/complaints/{complaint_id}", response_model=OfficerComplaintDetail)
async def get_officer_complaint(
    complaint_id: uuid.UUID,
    officer: Officer = Depends(get_current_officer),
    session: AsyncSession = Depends(get_session),
):
    # Fetch complaint with citizen and category info
    stmt = (
        select(
            Complaint,
            User.name.label("citizen_name"),
            User.phone.label("citizen_phone"),
            Category.name.label("category_name"),
        )
        .join(User, Complaint.user_id == User.id)
        .outerjoin(Category, Complaint.category_id == Category.id)
        .where(Complaint.id == complaint_id)
    )
    result = await session.execute(stmt)
    row = result.one_or_none()

    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Complaint not found")

    complaint: Complaint = row[0]

    # Officer must be assigned OR complaint must be unassigned
    if complaint.assigned_officer_id is not None and complaint.assigned_officer_id != officer.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorised to view this complaint")

    # Fetch phases
    phases_stmt = (
        select(ComplaintPhase)
        .where(ComplaintPhase.complaint_id == complaint_id)
        .order_by(ComplaintPhase.phase_number)
    )
    phases_result = await session.execute(phases_stmt)
    phases = phases_result.scalars().all()

    return OfficerComplaintDetail(
        id=complaint.id,
        tracking_number=complaint.tracking_number,
        user_id=complaint.user_id,
        category_id=complaint.category_id,
        assigned_officer_id=complaint.assigned_officer_id,
        title=complaint.title,
        description=complaint.description,
        raw_transcript=complaint.raw_transcript,
        language_detected=complaint.language_detected,
        status=complaint.status,
        priority=complaint.priority,
        location_lat=complaint.location_lat,
        location_lng=complaint.location_lng,
        location_address=complaint.location_address,
        created_at=complaint.created_at,
        updated_at=complaint.updated_at,
        resolved_at=complaint.resolved_at,
        citizen_name=row.citizen_name or "",
        citizen_phone=row.citizen_phone,
        category_name=row.category_name or "",
        phases=[
            PhaseResponse(
                id=p.id,
                complaint_id=p.complaint_id,
                officer_id=p.officer_id,
                phase_number=p.phase_number,
                title=p.title,
                description=p.description,
                status=p.status,
                created_at=p.created_at,
            )
            for p in phases
        ],
    )


# ---------------------------------------------------------------------------
# GET /officer/dashboard/stats
# ---------------------------------------------------------------------------
@router.get("/dashboard/stats")
async def dashboard_stats(
    officer: Officer = Depends(get_current_officer),
    session: AsyncSession = Depends(get_session),
):
    base = select(func.count()).select_from(Complaint).where(Complaint.assigned_officer_id == officer.id)

    total_result = await session.execute(base)
    total_complaints = total_result.scalar_one()

    pending_result = await session.execute(base.where(Complaint.status.in_(["registered", "assigned"])))
    pending_count = pending_result.scalar_one()

    in_progress_result = await session.execute(base.where(Complaint.status == "in_progress"))
    in_progress_count = in_progress_result.scalar_one()

    resolved_result = await session.execute(base.where(Complaint.status == "resolved"))
    resolved_count = resolved_result.scalar_one()

    return {
        "total_complaints": total_complaints,
        "pending_count": pending_count,
        "in_progress_count": in_progress_count,
        "resolved_count": resolved_count,
    }


# ---------------------------------------------------------------------------
# POST /officer/complaints/{complaint_id}/assign
# ---------------------------------------------------------------------------
@router.post("/complaints/{complaint_id}/assign")
async def assign_complaint(
    complaint_id: uuid.UUID,
    officer: Officer = Depends(get_current_officer),
    session: AsyncSession = Depends(get_session),
):
    complaint = await session.get(Complaint, complaint_id)
    if not complaint:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Complaint not found")

    if complaint.status != "registered":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Complaint is already assigned or not in registered state",
        )

    complaint.assigned_officer_id = officer.id
    complaint.status = "assigned"
    complaint.updated_at = datetime.now(timezone.utc)
    session.add(complaint)
    await session.commit()
    await session.refresh(complaint)

    return {
        "status": "assigned",
        "complaint_id": str(complaint.id),
        "assigned_officer_id": str(officer.id),
    }


# ---------------------------------------------------------------------------
# GET /internal/lookup-officer  (no auth — internal use by agent)
# ---------------------------------------------------------------------------
internal_router = APIRouter(prefix="/internal", tags=["internal"])


@internal_router.get("/lookup-officer")
async def lookup_officer(
    role: str = Query(...),
    ward: str = Query(...),
    session: AsyncSession = Depends(get_session),
):
    # Try exact match first, then partial match (ILIKE), then any officer with that role
    officer = None

    # 1. Exact match on ward name
    stmt = (
        select(Officer)
        .join(Locality, Officer.jurisdiction_id == Locality.id)
        .where(and_(Officer.role == role, Officer.is_active.is_(True), Locality.name == ward))
    )
    result = await session.execute(stmt)
    officer = result.scalar_one_or_none()

    # 2. Partial match (ward contains the search term or vice versa)
    if not officer:
        stmt = (
            select(Officer)
            .join(Locality, Officer.jurisdiction_id == Locality.id)
            .where(and_(
                Officer.role == role,
                Officer.is_active.is_(True),
                or_(Locality.name.ilike(f"%{ward}%"), Locality.name.ilike(f"%{ward.split()[0]}%") if ward else False),
            ))
        )
        result = await session.execute(stmt)
        officer = result.scalars().first()

    # 3. Fallback: any active officer with this role
    if not officer:
        stmt = select(Officer).where(and_(Officer.role == role, Officer.is_active.is_(True)))
        result = await session.execute(stmt)
        officer = result.scalars().first()

    if not officer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No matching officer found")

    return {
        "id": str(officer.id),
        "name": officer.name,
        "email": officer.email,
        "role": officer.role,
        "designation": officer.designation,
    }
