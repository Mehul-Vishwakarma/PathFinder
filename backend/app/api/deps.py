"""Shared dependency helpers.

INTERVIEW: learner-owned records (progress, mastery, attempts) must never
reference a learner that does not exist. With SQLite FK enforcement ON the DB
already rejects orphan writes at commit time, but user-facing endpoints should
return a clean 404 instead of an IntegrityError 500.
"""
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.api.auth import decode_access_token_claims
from app.db.database import get_db
from app.models import Learner


def require_learner(db: Session, learner_id: int) -> Learner:
    """Return the Learner or raise 404 — no fallback/demo learner."""
    learner = db.query(Learner).filter(Learner.id == learner_id).first()
    if learner is None:
        raise HTTPException(
            status_code=404,
            detail=f"Learner not found: {learner_id}. Create a profile first via POST /api/profile/create.",
        )
    return learner


_bearer = HTTPBearer(auto_error=False)


def get_current_learner(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: Session = Depends(get_db),
) -> Learner:
    """Phase 10R.4 identity dependency: token → learner, else 401.

    No fallback learner — missing, malformed, expired, or orphaned (deleted
    learner) credentials are all generic 401s with no implementation leakage.
    """
    if credentials is None or not credentials.credentials:
        raise HTTPException(status_code=401, detail="Authentication required")
    try:
        learner_id, token_epoch = decode_access_token_claims(credentials.credentials)
    except ValueError:
        raise HTTPException(status_code=401, detail="Invalid authentication credentials")
    learner = db.query(Learner).filter(Learner.id == learner_id).first()
    if learner is None:
        raise HTTPException(status_code=401, detail="Invalid authentication credentials")
    # Phase 10R.7 — a token minted under an older epoch is dead. This is what
    # makes a password reset kill sessions that were already live (e.g. an
    # attacker's) instead of leaving them valid until their 24h expiry. Same
    # generic 401 as every other credential failure — no epoch detail leaks.
    if token_epoch != (learner.token_epoch or 0):
        raise HTTPException(status_code=401, detail="Invalid authentication credentials")
    return learner


def require_self_or_404(client_learner_id: int | None, current: Learner) -> int:
    """Resolve the effective learner id from authentication.

    The client may still send learner_id as a compatibility field — it is
    NEVER trusted: omitted → server identity; equal → server identity;
    different → 403 (never silently switch, never operate as the other id).
    """
    if client_learner_id is None or client_learner_id == current.id:
        return current.id
    raise HTTPException(
        status_code=403,
        detail="Forbidden: cannot access another learner's data",
    )


def require_owned_attempt(attempt_learner_id: int, current: Learner, assessment_id: int):
    """Assessment ownership: another learner's attempt id reads as 404.

    INTERVIEW: 404 (not 403) for resource ids — confirming that attempt #X
    exists would itself leak learner B's activity to learner A.
    """
    if attempt_learner_id != current.id:
        raise HTTPException(status_code=404, detail=f"Assessment not found: {assessment_id}")
