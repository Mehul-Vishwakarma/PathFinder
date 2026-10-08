# Phase 10R.4 — auth request/response contracts.
from typing import Optional

from pydantic import BaseModel, Field, field_validator

from app.api.auth import MAX_PASSWORD_BYTES, password_within_bcrypt_limit

_BCRYPT_MESSAGE = (
    f"Password must be at most {MAX_PASSWORD_BYTES} bytes long "
    "(bcrypt's limit — accented and emoji characters count for more than one byte)."
)


def _check_password_bytes(value: str) -> str:
    if not password_within_bcrypt_limit(value):
        raise ValueError(_BCRYPT_MESSAGE)
    return value


class RegisterRequest(BaseModel):
    # Identity (required for V1 auth).
    email: str = Field(min_length=3, max_length=320)
    # max_length is a coarse char guard; the byte validator below is authoritative.
    password: str = Field(min_length=8, max_length=128)

    validate_password = field_validator("password")(_check_password_bytes)
    # Learner profile fields (same shape as LearnerProfile for onboarding).
    name: Optional[str] = None
    target_career: str = "genai_engineer"
    goal_description: Optional[str] = None
    experience_level: Optional[str] = None
    hours_per_week: Optional[float] = None


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=320)
    password: str = Field(min_length=1, max_length=128)

    # Login hashes nothing, but an over-long input would still reach bcrypt's
    # verify path — reject it here so both paths fail the same way.
    validate_password = field_validator("password")(_check_password_bytes)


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
    # Phase 10R.7 — the account's persisted target career (was only a JWT-local
    # / request-scoped value before; the account is now the source of truth).
    target_career: Optional[str] = None


class ForgotPasswordRequest(BaseModel):
    email: str = Field(min_length=3, max_length=320)


class ResetPasswordRequest(BaseModel):
    # Raw token as received from the emailed link.
    token: str = Field(min_length=10, max_length=256)
    # Same 8-char floor AND same bcrypt byte cap as RegisterRequest so the two
    # paths cannot diverge (a reset must not accept a password register rejects).
    new_password: str = Field(min_length=8, max_length=128)

    validate_new_password = field_validator("new_password")(_check_password_bytes)


class GenericMessageResponse(BaseModel):
    """Deliberately uniform response.

    The forgot-password endpoint returns this for BOTH known and unknown
    addresses so it can never be used to enumerate registered emails.
    """

    message: str
