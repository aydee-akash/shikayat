"""Chat API endpoint — text-based complaint filing with Together AI."""
from __future__ import annotations

from fastapi import APIRouter, Header, Request
from pydantic import BaseModel

from app.services.chat_service import chat, clear_session

router = APIRouter(prefix="/chat", tags=["chat"])


class LocationData(BaseModel):
    lat: float
    lng: float


class ChatRequest(BaseModel):
    message: str
    session_id: str | None = None
    language: str | None = None
    location: LocationData | None = None


class ChatResponse(BaseModel):
    session_id: str
    response: str
    tool_calls: list[dict] | None = None
    registered: dict | None = None


@router.post("/message", response_model=ChatResponse)
async def send_message(
    body: ChatRequest,
    request: Request,
    authorization: str | None = Header(default=None),
):
    """Send a message to the complaint agent and get a response."""
    api_base_url = str(request.base_url).rstrip("/")
    auth_token = ""
    if authorization and authorization.lower().startswith("bearer "):
        auth_token = authorization[7:]

    location = None
    if body.location:
        location = {"lat": body.location.lat, "lng": body.location.lng}

    result = await chat(
        user_message=body.message,
        session_id=body.session_id,
        language=body.language,
        location=location,
        api_base_url=api_base_url,
        auth_token=auth_token,
    )
    return ChatResponse(**result)


@router.post("/reset")
async def reset_session(body: dict):
    """Clear a chat session."""
    session_id = body.get("session_id", "")
    if session_id:
        clear_session(session_id)
    return {"status": "ok"}
