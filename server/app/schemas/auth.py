import uuid

from pydantic import BaseModel


class SendOTPRequest(BaseModel):
    phone: str


class SendOTPResponse(BaseModel):
    message: str
    phone_masked: str


class VerifyOTPRequest(BaseModel):
    phone: str
    otp: str


class OfficerLoginRequest(BaseModel):
    email: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user_type: str  # "citizen" or "officer"
    user_id: uuid.UUID


class RefreshRequest(BaseModel):
    refresh_token: str
