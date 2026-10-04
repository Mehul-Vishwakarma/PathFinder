"""Shared dependency helpers.

INTERVIEW: learner-owned records (progress, mastery, attempts) must never
reference a learner that does not exist. With SQLite FK enforcement ON the DB
already rejects orphan writes at commit time, but user-facing endpoints should
return a clean 404 instead of an IntegrityError 500.
"""
from fastapi import HTTPException
from sqlalchemy.orm import Session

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
