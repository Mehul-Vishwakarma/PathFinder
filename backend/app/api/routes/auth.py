# Phase 10R.4 — minimum auth routes: register / login / me.
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.auth import create_access_token, hash_password, verify_password
from app.api.deps import get_current_learner
from app.db.database import get_db
from app.models import Learner
from app.schemas.auth import LoginRequest, MeResponse, RegisterRequest, TokenResponse

router = APIRouter(prefix="/api/auth", tags=["Auth"])


def _normalize_email(email: str) -> str:
    return email.strip().lower()


@router.post("/register", response_model=TokenResponse)
def register(request: RegisterRequest, db: Session = Depends(get_db)):
    """Create a learner + credential, return a bearer token.

    V1 demo onboarding in one call: profile fields mirror POST
    /api/profile/create so the existing product flow is preserved, with
    email/password establishing the new identity boundary.
    """
    email = _normalize_email(request.email)
    if "@" not in email:
        raise HTTPException(status_code=400, detail="Invalid email address")
    if db.query(Learner).filter(Learner.email == email).first() is not None:
        raise HTTPException(status_code=409, detail="Email already registered")

    learner = Learner(
        name=(request.name or "Learner").strip() or "Learner",
        goal=request.goal_description or f"Prepare for {request.target_career}",
        experience_level=request.experience_level or "beginner",
        hours_per_week=float(request.hours_per_week if request.hours_per_week is not None else 10.0),
        deadline_months=0,
        email=email,
        password_hash=hash_password(request.password),
    )
    db.add(learner)
    db.commit()
    db.refresh(learner)
    return TokenResponse(
        access_token=create_access_token(learner.id),
        learner_id=learner.id,
    )


@router.post("/login", response_model=TokenResponse)
def login(request: LoginRequest, db: Session = Depends(get_db)):
    """Verify credential, return a bearer token. Generic failure message."""
    email = _normalize_email(request.email)
    learner = db.query(Learner).filter(Learner.email == email).first()
    if learner is None or not learner.password_hash or not verify_password(
        request.password, learner.password_hash
    ):
        # INTERVIEW: identical response for unknown email vs wrong password —
        # distinguishing them lets attackers enumerate registered emails.
        raise HTTPException(status_code=401, detail="Invalid authentication credentials")
    return TokenResponse(
        access_token=create_access_token(learner.id),
        learner_id=learner.id,
    )


@router.get("/me", response_model=MeResponse)
def me(current: Learner = Depends(get_current_learner)):
    # INTERVIEW: password_hash is never serialized — no response model field,
    # no token claim, no log line carries it.
    return MeResponse(
        learner_id=current.id,
        email=current.email,
        name=current.name,
        goal=current.goal,
        experience_level=current.experience_level,
        hours_per_week=current.hours_per_week,
    )
