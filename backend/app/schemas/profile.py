# INTERVIEW PREP: See backend/docs/INTERVIEW_PREP_COMMIT3.md — Schema & Validation section
# Q: Why Field(default_factory=list) vs = []? / Why Optional[str] for experience_level?
from pydantic import BaseModel, Field, field_validator
from typing import List, Optional

from app.api.auth import MAX_PASSWORD_BYTES, password_within_bcrypt_limit


class LearnerSkill(BaseModel):
    skill_id: str
    mastery: float = Field(ge=0, le=100)  # INTERVIEW: ge/le enforces 0-100 at validation boundary
    confidence: float = Field(default=0.5, ge=0, le=1)  # INTERVIEW: default + range guards LLM hallucination


class LearnerProfile(BaseModel):
    name: Optional[str] = None

    target_career: str

    goal_description: Optional[str] = None

    experience_level: Optional[str] = None  # INTERVIEW: must be Optional — LLM returns null when user omits experience

    skills: List[LearnerSkill] = Field(default_factory=list)  # INTERVIEW: default_factory avoids mutable-default bug (shared [] across instances)

    completed_courses: List[str] = Field(default_factory=list)

    completed_projects: List[str] = Field(default_factory=list)

    interests: List[str] = Field(default_factory=list)

    hours_per_week: Optional[float] = None

    deadline: Optional[str] = None

    learning_preference: Optional[str] = None

    # Phase 10R.4: optional credential — onboarding can establish identity in
    # the same call (demo flow preserved). Omitted → legacy credential-less
    # learner (public demo data only; protected endpoints need a credential).
    email: Optional[str] = None
    password: Optional[str] = None

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: Optional[str]) -> Optional[str]:
        """Optional credential, but when present it must fit bcrypt's limit."""
        if value is None:
            return value
        if not password_within_bcrypt_limit(value):
            raise ValueError(
                f"Password must be at most {MAX_PASSWORD_BYTES} bytes long "
                "(bcrypt's limit — accented and emoji characters count for more "
                "than one byte)."
            )
        return value


class LearnerGoalUpdate(BaseModel):
    """PATCH body for editing the persisted goal on the account.

    Every field is optional: the client sends only what changed. Bounds are
    enforced here so a bad hours value is a 422, not a corrupt learner row.
    """

    name: Optional[str] = Field(default=None, max_length=120)
    target_career: Optional[str] = Field(default=None, max_length=64)
    goal_description: Optional[str] = Field(default=None, max_length=500)
    experience_level: Optional[str] = Field(default=None, max_length=32)
    hours_per_week: Optional[float] = Field(default=None, gt=0, le=168)