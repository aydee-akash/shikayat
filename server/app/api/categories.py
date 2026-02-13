from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from app.core.database import get_session
from app.models.category import Category
from app.models.locality import Locality

router = APIRouter(tags=["reference"])


@router.get("/categories")
async def list_categories(session: AsyncSession = Depends(get_session)):
    result = await session.execute(select(Category))
    return result.scalars().all()


@router.get("/localities")
async def list_localities(session: AsyncSession = Depends(get_session)):
    result = await session.execute(select(Locality))
    return result.scalars().all()
