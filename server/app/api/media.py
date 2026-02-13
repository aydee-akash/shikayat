"""Media upload and retrieval endpoints."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from app.core.database import get_session
from app.core.s3 import generate_presigned_url, upload_file
from app.core.security import decode_token
from app.models.complaint import Complaint
from app.models.media import MediaAttachment
from app.schemas.media import MediaAttachmentResponse

router = APIRouter(tags=["media"])
security = HTTPBearer()

MAX_FILE_SIZE = 10 * 1024 * 1024  # 10MB


async def _get_caller(
    credentials: HTTPAuthorizationCredentials = Depends(security),
) -> tuple[str, str]:
    """Return (user_id, user_type) from token. Works for both citizen and officer."""
    payload = decode_token(credentials.credentials)
    if not payload or payload.get("type") != "access":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    user_id = payload.get("sub")
    user_type = payload.get("user_type")
    if not user_id or user_type not in ("citizen", "officer"):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    return user_id, user_type


async def _check_access(
    complaint_id: uuid.UUID,
    user_id: str,
    user_type: str,
    session: AsyncSession,
) -> Complaint:
    """Verify the caller has access to this complaint."""
    complaint = await session.get(Complaint, complaint_id)
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")
    if user_type == "citizen" and str(complaint.user_id) != user_id:
        raise HTTPException(status_code=404, detail="Complaint not found")
    if user_type == "officer" and complaint.assigned_officer_id and str(complaint.assigned_officer_id) != user_id:
        raise HTTPException(status_code=403, detail="Not assigned to you")
    return complaint


def _to_response(media: MediaAttachment) -> MediaAttachmentResponse:
    return MediaAttachmentResponse(
        id=media.id,
        complaint_id=media.complaint_id,
        uploaded_by_type=media.uploaded_by_type,
        file_type=media.file_type,
        mime_type=media.mime_type,
        url=generate_presigned_url(media.file_key),
        created_at=media.created_at,
    )


@router.post(
    "/complaints/{complaint_id}/media",
    response_model=MediaAttachmentResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_media(
    complaint_id: uuid.UUID,
    file: UploadFile = File(...),
    caller: tuple[str, str] = Depends(_get_caller),
    session: AsyncSession = Depends(get_session),
):
    """Upload a photo to a complaint."""
    user_id, user_type = caller
    await _check_access(complaint_id, user_id, user_type, session)

    # Validate file type
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Only image files are allowed")

    # Read and validate size
    content = await file.read()
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="File too large (max 10MB)")

    # Generate S3 key
    ext = (file.filename or "photo.jpg").rsplit(".", 1)[-1] if file.filename else "jpg"
    s3_key = f"complaints/{complaint_id}/{uuid.uuid4()}.{ext}"

    # Upload to S3
    import io
    upload_file(io.BytesIO(content), s3_key, file.content_type)

    # Save to DB
    media = MediaAttachment(
        complaint_id=complaint_id,
        uploaded_by_type=user_type,
        uploaded_by_id=uuid.UUID(user_id),
        file_key=s3_key,
        file_type="image",
        mime_type=file.content_type,
    )
    session.add(media)
    await session.commit()
    await session.refresh(media)

    return _to_response(media)


@router.get(
    "/complaints/{complaint_id}/media",
    response_model=list[MediaAttachmentResponse],
)
async def list_media(
    complaint_id: uuid.UUID,
    caller: tuple[str, str] = Depends(_get_caller),
    session: AsyncSession = Depends(get_session),
):
    """List all media attachments for a complaint."""
    user_id, user_type = caller
    await _check_access(complaint_id, user_id, user_type, session)

    stmt = (
        select(MediaAttachment)
        .where(MediaAttachment.complaint_id == complaint_id)
        .order_by(MediaAttachment.created_at)
    )
    result = await session.execute(stmt)
    attachments = result.scalars().all()

    return [_to_response(m) for m in attachments]


@router.post(
    "/chat/{session_id}/media",
    response_model=MediaAttachmentResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_session_media(
    session_id: str,
    file: UploadFile = File(...),
    caller: tuple[str, str] = Depends(_get_caller),
    session: AsyncSession = Depends(get_session),
):
    """Upload a photo during chat (before complaint is registered)."""
    user_id, user_type = caller

    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Only image files are allowed")

    content = await file.read()
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="File too large (max 10MB)")

    ext = (file.filename or "photo.jpg").rsplit(".", 1)[-1] if file.filename else "jpg"
    s3_key = f"sessions/{session_id}/{uuid.uuid4()}.{ext}"

    import io
    upload_file(io.BytesIO(content), s3_key, file.content_type)

    media = MediaAttachment(
        complaint_id=None,
        session_id=session_id,
        uploaded_by_type=user_type,
        uploaded_by_id=uuid.UUID(user_id),
        file_key=s3_key,
        file_type="image",
        mime_type=file.content_type,
    )
    session.add(media)
    await session.commit()
    await session.refresh(media)

    return _to_response(media)
