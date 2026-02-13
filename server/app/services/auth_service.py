from __future__ import annotations

import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.firebase import verify_firebase_token
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    verify_password,
)
from app.models.officer import Officer
from app.models.user import User


async def authenticate_with_firebase(
    session: AsyncSession, firebase_id_token: str, name: str | None = None
) -> dict | None:
    """Verify Firebase ID token, get/create user, return our JWT tokens."""
    claims = verify_firebase_token(firebase_id_token)
    if not claims:
        return None

    phone = claims.get("phone_number")
    if not phone:
        return None

    # Get or create user from phone number, update name if provided
    user = await _get_or_create_user(session, phone, name)
    return _create_citizen_tokens(user)


async def _get_or_create_user(session: AsyncSession, phone: str, name: str | None = None) -> User:
    stmt = select(User).where(User.phone == phone)
    result = await session.execute(stmt)
    user = result.scalar_one_or_none()
    if not user:
        user = User(phone=phone, name=name)
        session.add(user)
        await session.commit()
        await session.refresh(user)
    elif name and not user.name:
        # Update name if not set yet
        user.name = name
        session.add(user)
        await session.commit()
        await session.refresh(user)
    return user


def _create_citizen_tokens(user: User) -> dict:
    data = {"sub": str(user.id), "user_type": "citizen"}
    return {
        "access_token": create_access_token(data),
        "refresh_token": create_refresh_token(data),
        "token_type": "bearer",
        "user_type": "citizen",
        "user_id": user.id,
    }


async def authenticate_officer(session: AsyncSession, email: str, password: str) -> Officer | None:
    stmt = select(Officer).where(Officer.email == email)
    result = await session.execute(stmt)
    officer = result.scalar_one_or_none()
    if not officer or not verify_password(password, officer.password_hash):
        return None
    return officer


def create_officer_tokens(officer: Officer) -> dict:
    data = {"sub": str(officer.id), "user_type": "officer"}
    return {
        "access_token": create_access_token(data),
        "refresh_token": create_refresh_token(data),
        "token_type": "bearer",
        "user_type": "officer",
        "user_id": officer.id,
    }


async def refresh_tokens(session: AsyncSession, refresh_token: str) -> dict | None:
    payload = decode_token(refresh_token)
    if not payload or payload.get("type") != "refresh":
        return None

    user_type = payload.get("user_type")
    user_id = payload.get("sub")
    if not user_type or not user_id:
        return None

    if user_type == "citizen":
        user = await session.get(User, uuid.UUID(user_id))
        if not user:
            return None
        return _create_citizen_tokens(user)
    elif user_type == "officer":
        officer = await session.get(Officer, uuid.UUID(user_id))
        if not officer or not officer.is_active:
            return None
        return create_officer_tokens(officer)
    return None
