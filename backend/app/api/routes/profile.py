# INTERVIEW PREP: See backend/docs/INTERVIEW_PREP_COMMIT3.md — API & Validation Layers section
import os
import time

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.api.deps import get_current_learner, require_learner, require_self_or_404
from app.data_loader import load_careers
from app.db.database import get_db
from app.models import Learner, MasteryHistory
from app.schemas.profile import LearnerGoalUpdate, LearnerProfile


router = APIRouter(
    prefix="/api/profile",
    tags=["Learner Profile"]
)

# V1 default career — used when a learner row predates the persisted column.
DEFAULT_CAREER = "genai_engineer"

# Onboarding (create) and LLM extraction are necessarily unauthenticated, but
# each accepted call either writes a learner row or spends a Gemini request, so
# an uncapped loop is a cheap DoS / cost vector. Fixed-window per client IP,
# in-memory (single worker on free-tier hosting) — same approach as the reset
# limiter. Test/dev bypasses so the suite is not rate-limited.
_CREATE_RATE_LIMIT = 10
_EXTRACT_RATE_LIMIT = 15
_RATE_WINDOW_SECONDS = 3600
_MAX_EXTRACT_MESSAGE_CHARS = 2000
_create_hits: dict[str, list[float]] = {}
_extract_hits: dict[str, list[float]] = {}


def _client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def _rate_limited(hits_map: dict[str, list[float]], ip: str, limit: int) -> bool:
    """True when this IP already used its quota for this window."""
    if os.getenv("APP_ENV", "").strip().lower() in ("test", "development"):
        return False
    now = time.monotonic()
    hits = [t for t in hits_map.get(ip, []) if now - t < _RATE_WINDOW_SECONDS]
    if len(hits) >= limit:
        return True
    hits_map[ip] = hits + [now]
    return False


@router.post("/create")
def create_profile(
    profile: LearnerProfile,
    request: Request,
    db: Session = Depends(get_db),
):
    # INTERVIEW: Phase 10R.2 — /profile/create now PERSISTS the learner.
    # LearnerProfile (Pydantic) validates the request; the Learner row
    # (relational source of truth) is written here, and any self-assessed
    # skills seed MasteryHistory so adaptation has a baseline on first read.
    # Catalog data (careers, prerequisites, resources) stays in curated JSON —
    # only learner-owned state is relational.
    if _rate_limited(_create_hits, _client_ip(request), _CREATE_RATE_LIMIT):
        raise HTTPException(
            status_code=429,
            detail="Too many profile creations from this address. Please try again later.",
        )

    # Phase 10R.4: optional email/password establishes the auth identity in
    # the same onboarding call. Returned access_token is present only then.
    from app.api.auth import create_access_token, hash_password

    email = None
    password_hash = None
    if profile.email is not None or profile.password is not None:
        if not profile.email or not profile.password:
            raise HTTPException(
                status_code=400,
                detail="Both email and password are required to set a credential.",
            )
        email = profile.email.strip().lower()
        if "@" not in email:
            raise HTTPException(status_code=400, detail="Invalid email address")
        if len(profile.password) < 8:
            raise HTTPException(
                status_code=400, detail="Password must be at least 8 characters."
            )
        if db.query(Learner).filter(Learner.email == email).first() is not None:
            raise HTTPException(status_code=409, detail="Email already registered")
        password_hash = hash_password(profile.password)

    learner = Learner(
        name=(profile.name or "Learner").strip() or "Learner",
        goal=profile.goal_description or f"Prepare for {profile.target_career}",
        experience_level=profile.experience_level or "beginner",
        hours_per_week=float(profile.hours_per_week if profile.hours_per_week is not None else 10.0),
        deadline_months=0,
        email=email,
        password_hash=password_hash,
        # Phase 10R.7 — persist the career on the account (progress/certificates
        # scope to it), instead of leaving it only in the request/localStorage.
        target_career=profile.target_career or DEFAULT_CAREER,
    )
    db.add(learner)
    db.flush()  # assign learner.id before writing child rows

    for skill in profile.skills:
        db.add(
            MasteryHistory(
                learner_id=learner.id,
                skill_id=skill.skill_id,
                mastery=float(skill.mastery),
                source="self_assessment",
            )
        )

    db.commit()
    db.refresh(learner)

    response = {
        "message": "Learner profile created successfully",
        "learner_id": learner.id,
        "profile": profile,
    }
    if password_hash is not None:
        response["access_token"] = create_access_token(learner.id, learner.token_epoch or 0)
        response["token_type"] = "bearer"
    return response


@router.get("/{learner_id}")
def get_profile(
    learner_id: int,
    db: Session = Depends(get_db),
    current: Learner = Depends(get_current_learner),
):
    # Phase 10R.4: authenticated + self-only — another learner's id → 403.
    require_self_or_404(learner_id, current)
    # INTERVIEW: profile round trip — read back persisted learner state.
    learner = require_learner(db, learner_id)

    mastery_rows = (
        db.query(MasteryHistory)
        .filter(MasteryHistory.learner_id == learner_id)
        .all()
    )

    return {
        "learner_id": learner.id,
        "name": learner.name,
        "goal": learner.goal,
        "experience_level": learner.experience_level,
        "hours_per_week": learner.hours_per_week,
        "skills": [
            {
                "skill_id": row.skill_id,
                "mastery": row.mastery,
                "source": row.source,
            }
            for row in mastery_rows
        ],
    }

@router.post("/extract")
def extract_profile(payload: dict, request: Request):

    if _rate_limited(_extract_hits, _client_ip(request), _EXTRACT_RATE_LIMIT):
        raise HTTPException(
            status_code=429,
            detail="Too many profile extractions from this address. Please try again later.",
        )

    user_message = payload.get("message")

    if not user_message:
        raise HTTPException(
            status_code=400,
            detail="Message is required."
        )

    # Bound the prompt: an unbounded message is unbounded Gemini cost.
    if not isinstance(user_message, str) or len(user_message) > _MAX_EXTRACT_MESSAGE_CHARS:
        raise HTTPException(
            status_code=400,
            detail=(
                "Message must be a string of at most "
                f"{_MAX_EXTRACT_MESSAGE_CHARS} characters."
            ),
        )

    # Knowledge loading — uses defensive loader compatible with current data files
    from app.data_loader import load_skills, load_careers
    from app.services.ai.llm_service import LLMService

    skills = load_skills()
    careers = load_careers()

    llm = LLMService()

    extracted = llm.extract_learner_profile(
        user_message=user_message,
        available_skills=skills,
        available_careers=careers,
    )

    # INTERVIEW: Defense-in-depth — prompt says "only use valid IDs" but we still filter; never trust LLM output
    # Filter out skills not in our catalog (LLMs sometimes invent skill IDs)
    valid_skill_ids = {s["id"] for s in skills}
    if "skills" in extracted:
        extracted["skills"] = [
            s for s in extracted["skills"]
            if s.get("skill_id") in valid_skill_ids
        ]

    # INTERVIEW: Canonical ID check — "Data Scientist" != "data_scientist"; downstream joins depend on exact ID
    # Ensure target_career is a valid career ID
    valid_career_ids = {c["id"] for c in careers}
    if extracted.get("target_career") not in valid_career_ids:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid career: {extracted.get('target_career')}. Must be one of: {sorted(valid_career_ids)}"
        )

    # INTERVIEW: Final gate — Pydantic validates ranges/types; ValidationError → 400 not 500
    # Pydantic validation: LLM JSON → reliable LearnerProfile
    try:
        validated_profile = LearnerProfile(**extracted)
    except ValidationError as e:
        raise HTTPException(
            status_code=400,
            detail=f"Profile extraction failed validation: {e}"
        )

    return {
        "message": "Learner profile extracted successfully",
        "profile": validated_profile,
    }


@router.patch("/me")
def update_my_goal(
    update: LearnerGoalUpdate,
    db: Session = Depends(get_db),
    current: Learner = Depends(get_current_learner),
):
    """Persist goal edits to the authenticated account.

    Single place to edit a goal: the account row is the source of truth, so a
    career change survives logout/another browser instead of living in
    localStorage. Identity comes from the bearer token, never the body.
    """
    career = None
    if update.target_career is not None:
        career = update.target_career.strip().lower()
        valid_careers = {c["id"] for c in load_careers()}
        # INTERVIEW: canonical-ID gate — "Data Scientist" != "data_scientist".
        if career not in valid_careers:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid career: {career}. Must be one of: {sorted(valid_careers)}",
            )
        current.target_career = career

    if update.goal_description is not None:
        current.goal = update.goal_description.strip() or current.goal
    elif career is not None:
        # Keep the human-readable goal in step with the machine-readable career.
        current.goal = f"Prepare for {career}"

    if update.hours_per_week is not None:
        current.hours_per_week = float(update.hours_per_week)
    if update.experience_level is not None:
        current.experience_level = update.experience_level.strip() or current.experience_level
    if update.name is not None:
        current.name = update.name.strip() or current.name

    db.commit()
    db.refresh(current)
    return {
        "message": "Goal updated",
        "learner_id": current.id,
        "name": current.name,
        "target_career": current.target_career or DEFAULT_CAREER,
        "goal": current.goal,
        "experience_level": current.experience_level,
        "hours_per_week": current.hours_per_week,
    }