from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_session
from app.schemas.auth import (
    OfficerLoginRequest,
    RefreshRequest,
    TokenResponse,
)
from app.services.auth_service import (
    authenticate_officer,
    authenticate_with_firebase,
    create_officer_tokens,
    refresh_tokens,
)

router = APIRouter(prefix="/auth", tags=["auth"])


class FirebaseAuthRequest(BaseModel):
    firebase_id_token: str
    name: str | None = None  # Citizen provides name on first login


@router.post("/firebase-verify", response_model=TokenResponse)
async def firebase_verify(
    req: FirebaseAuthRequest,
    session: AsyncSession = Depends(get_session),
):
    """Verify Firebase ID token (after client-side phone OTP), issue our JWT.

    Citizen auth flow:
    1. PWA uses Firebase SDK for phone + OTP verification
    2. Firebase gives client an ID token
    3. Client sends ID token + optional name here
    4. We verify it, get/create user (set name if provided), return our JWT
    """
    tokens = await authenticate_with_firebase(session, req.firebase_id_token, req.name)
    if not tokens:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Firebase token or missing phone number",
        )
    return TokenResponse(**tokens)


@router.post("/officer/login", response_model=TokenResponse)
async def officer_login(
    req: OfficerLoginRequest,
    session: AsyncSession = Depends(get_session),
):
    officer = await authenticate_officer(session, req.email, req.password)
    if not officer:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")

    tokens = create_officer_tokens(officer)
    return TokenResponse(**tokens)


@router.post("/refresh", response_model=TokenResponse)
async def refresh(
    req: RefreshRequest,
    session: AsyncSession = Depends(get_session),
):
    tokens = await refresh_tokens(session, req.refresh_token)
    if not tokens:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")
    return TokenResponse(**tokens)
