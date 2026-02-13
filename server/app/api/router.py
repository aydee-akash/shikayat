from fastapi import APIRouter

from app.api.auth import router as auth_router
from app.api.categories import router as categories_router
from app.api.chat import router as chat_router
from app.api.complaints import router as complaints_router
from app.api.media import router as media_router
from app.api.health import router as health_router
from app.api.officer import internal_router, router as officer_router
from app.api.ws import router as ws_router

api_router = APIRouter(prefix="/api/v1")

api_router.include_router(auth_router)
api_router.include_router(complaints_router)
api_router.include_router(categories_router)
api_router.include_router(health_router)
api_router.include_router(ws_router)
api_router.include_router(officer_router)
api_router.include_router(internal_router)
api_router.include_router(chat_router)
api_router.include_router(media_router)
