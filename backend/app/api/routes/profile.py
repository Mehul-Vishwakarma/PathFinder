# INTERVIEW PREP: See backend/docs/INTERVIEW_PREP_COMMIT3.md — API & Validation Layers section
from fastapi import APIRouter, Depends, HTTPException
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.api.deps import get_current_learner, require_learner, require_self_or_404
from app.db.database import get_db
from app.models import Learner, MasteryHistory
from app.schemas.profile import LearnerProfile


router = APIRouter(
    prefix="/api/profile",
    tags=["Learner Profile"]
)


@router.post("/create")
def create_profile(profile: LearnerProfile, db: Session = Depends(get_db)):
    # INTERVIEW: Phase 10R.2 — /profile/create now PERSISTS the learner.
    # LearnerProfile (Pydantic) validates the request; the Learner row
    # (relational source of truth) is written here, and any self-assessed
    # skills seed MasteryHistory so adaptation has a baseline on first read.
    # Catalog data (careers, prerequisites, resources) stays in curated JSON —
    # only learner-owned state is relational.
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
        response["access_token"] = create_access_token(learner.id)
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
def extract_profile(payload: dict):

    user_message = payload.get("message")

    if not user_message:
        raise HTTPException(
            status_code=400,
            detail="Message is required."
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