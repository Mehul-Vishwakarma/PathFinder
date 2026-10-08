# Phase 10R.4 — minimum auth routes: register / login / me.
import logging
import os
import time

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app.api.auth import create_access_token, hash_password, verify_password
from app.api.deps import get_current_learner
from app.db.database import get_db
from app.models import Learner
from app.schemas.auth import (
    ForgotPasswordRequest,
    GenericMessageResponse,
    LoginRequest,
    MeResponse,
    RegisterRequest,
    ResetPasswordRequest,
    TokenResponse,
)
from app.services.password_reset import (
    ResetTokenInvalid,
    deliver_reset_link,
    is_token_usable,
    issue_reset_token,
    redeem_reset_token,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/auth", tags=["Auth"])


def _normalize_email(email: str) -> str:
    return email.strip().lower()


# V1 abuse guard for the public forgot-password endpoint: each accepted request
# writes a token row, so an uncapped endpoint lets anyone fill the table with a
# loop, and an uncapped delivery endpoint would let anyone mail arbitrary
# addresses. Fixed window per client IP, in-memory (single worker on free-tier
# hosting) — same approach and rationale as the demo-session limit.
_RESET_RATE_LIMIT = 5
_RESET_RATE_WINDOW_SECONDS = 3600
_reset_hits: dict[str, list[float]] = {}

# One response for every outcome of forgot-password, including "no such
# account". Changing this string would reintroduce an enumeration oracle.
_RESET_REQUESTED_MESSAGE = (
    "If an account exists for that email, a password reset link is on its way."
)


def _reset_rate_limited(ip: str) -> bool:
    """True when this IP already used its forgot-password quota this window."""
    if os.getenv("APP_ENV", "").strip().lower() in ("test", "development"):
        return False
    now = time.monotonic()
    hits = [t for t in _reset_hits.get(ip, []) if now - t < _RESET_RATE_WINDOW_SECONDS]
    if len(hits) >= _RESET_RATE_LIMIT:
        return True
    _reset_hits[ip] = hits + [now]
    return False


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
        # Phase 10R.7 — persist the career on the account so progress and
        # certificates scope to it without trusting a per-request value.
        target_career=request.target_career or "genai_engineer",
    )
    db.add(learner)
    db.commit()
    db.refresh(learner)
    return TokenResponse(
        access_token=create_access_token(learner.id, learner.token_epoch or 0),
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
        access_token=create_access_token(learner.id, learner.token_epoch or 0),
        learner_id=learner.id,
    )


@router.post("/forgot-password", response_model=GenericMessageResponse)
def forgot_password(
    payload: ForgotPasswordRequest, request: Request, db: Session = Depends(get_db)
):
    """Issue a password reset link if the address belongs to an account.

    INTERVIEW: this endpoint is a deliberate enumeration countermeasure. The
    response body and status are identical for a known address, an unknown
    address, and a credential-less (demo) learner — an attacker learns nothing
    about which emails are registered. Work for a real account happens exactly
    as it would for a fake one; only the delivered link differs.
    """
    ip = request.client.host if request.client else "unknown"
    if _reset_rate_limited(ip):
        # 429 is fine to distinguish: it is rate-limit state, not account
        # existence, and it applies identically to every address.
        raise HTTPException(
            status_code=429,
            detail="Too many password reset requests. Please try again later.",
        )

    email = _normalize_email(payload.email)
    learner = db.query(Learner).filter(Learner.email == email).first()

    # A demo learner has no password_hash and therefore no password to reset.
    # Treated exactly like an unknown address.
    if learner is not None and learner.password_hash:
        raw_token, _expires_at = issue_reset_token(db, learner)
        db.commit()
        result = deliver_reset_link(learner.email, raw_token)
        if not result.delivered:
            # Operator-facing signal only — never leaked in the HTTP response.
            logger.warning("Password reset link not emailed: %s", result.detail)

    return GenericMessageResponse(message=_RESET_REQUESTED_MESSAGE)


@router.get("/reset-password", response_model=GenericMessageResponse)
def verify_reset_token(token: str, db: Session = Depends(get_db)):
    """Read-only check that a reset link is still usable.

    Lets the UI show "this link has expired" before the user types a new
    password, instead of making them fill the form only to be rejected. It does
    NOT consume the token, and it deliberately returns the same generic 400 as
    redemption for every unusable token, so it is not a probing oracle.
    """
    if not is_token_usable(db, token):
        raise HTTPException(
            status_code=400,
            detail="This password reset link is invalid or has expired. "
            "Please request a new one.",
        )
    return GenericMessageResponse(message="This reset link is valid.")


@router.post("/reset-password", response_model=GenericMessageResponse)
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    """Redeem a reset token and set a new password.

    INTERVIEW: every failure — unknown, malformed, expired, already-used, or
    learnerless token — collapses to one generic 400. Distinguishing them would
    let an attacker probe which guessed tokens ever existed.
    """
    try:
        redeem_reset_token(db, payload.token, payload.new_password)
    except ResetTokenInvalid:
        raise HTTPException(
            status_code=400,
            detail="This password reset link is invalid or has expired. "
            "Please request a new one.",
        )
    return GenericMessageResponse(
        message="Your password has been reset. You can sign in now."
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
        target_career=current.target_career or "genai_engineer",
    )
