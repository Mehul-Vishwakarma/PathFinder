# Phase 10R.4 — auth request/response contracts.
from typing import Optional

from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    # Identity (required for V1 auth).
    email: str = Field(min_length=3, max_length=320)
    password: str = Field(min_length=8, max_length=128)
    # Learner profile fields (same shape as LearnerProfile for onboarding).
    name: Optional[str] = None
    target_career: str = "genai_engineer"
    goal_description: Optional[str] = None
    experience_level: Optional[str] = None
    hours_per_week: Optional[float] = None


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=320)
    password: str = Field(min_length=1, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    learner_id: int


class MeResponse(BaseModel):
    learner_id: int
    email: Optional[str] = None
    name: str
    goal: str
    experience_level: str
    hours_per_week: float


class ForgotPasswordRequest(BaseModel):
    email: str = Field(min_length=3, max_length=320)


class ResetPasswordRequest(BaseModel):
    # Raw token as received from the emailed link.
    token: str = Field(min_length=10, max_length=256)
    # Same 8-char floor as RegisterRequest so the two paths cannot diverge.
    new_password: str = Field(min_length=8, max_length=128)


class GenericMessageResponse(BaseModel):
    """Deliberately uniform response.

    The forgot-password endpoint returns this for BOTH known and unknown
    addresses so it can never be used to enumerate registered emails.
    """

    message: str
