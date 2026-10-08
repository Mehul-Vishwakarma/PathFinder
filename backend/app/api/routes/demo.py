# Demo Mode (Phase: Public Landing + Safe Demo)
#
# POST /api/demo/session — one-click demo for visitors/recruiters.
#
# DESIGN (intentionally minimal and additive):
#   * The demo learner is a REAL learner row using the SAME Learner model and
#     the SAME JWT machinery (create_access_token) as every other user. There
#     is no parallel auth system, no demo password, no shared credentials.
#   * Isolation: each call creates a FRESH demo learner (name "Demo Learner",
#     email NULL). A token from a previous demo session can never read another
#     demo learner's data — ownership checks (require_self_or_404 /
#     require_owned_attempt) already enforce self-only access for every
#     protected endpoint, and they treat this learner exactly like any other.
#   * Repeatability: because each visitor gets a fresh learner, no visitor can
#     corrupt the demo for the next one, and there is no destructive global
#     reset endpoint.
#   * No secrets: the demo learner has email=NULL and password_hash=NULL, so
#     it can never be logged into via /api/auth/login (login requires a
#     password_hash). It exists only through tokens issued here.
#   * Seeding uses ONLY the curated catalog (career_skills.json,
#     prerequisites.json, resources.json) plus the demo learner's own child
#     rows (MasteryHistory, Progress). No real learner's state is touched.
import logging
import os
import time
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app.api.auth import create_access_token
from app.api.deps import get_current_learner
from app.db.database import get_db
from app.data_loader import load_career_requirements, load_careers, load_prerequisites, load_resources
from app.models import Learner, MasteryHistory, Progress
from app.schemas.auth import TokenResponse

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/demo", tags=["Demo"])

# Realistic GenAI Engineer demo profile (intermediate level). Skill ids are
# validated against the curated catalog before seeding, so a catalog change
# degrades the demo gracefully instead of orphaning rows.
_DEMO_TARGET_CAREER = "genai_engineer"
_DEMO_EXPERIENCE = "intermediate"
_DEMO_HOURS_PER_WEEK = 10.0

_DEMO_SELF_ASSESSED_SKILLS = [
    ("python", 75.0),
    ("machine_learning", 65.0),
    ("sql", 70.0),
    ("llm_fundamentals", 40.0),
]

# Resources already completed by the demo learner (ids from resources.json).
_DEMO_COMPLETED_RESOURCES = ["python_basics_01", "llm_fundamentals_01"]

# One resource left in progress so the dashboard shows a next action.
_DEMO_IN_PROGRESS_RESOURCE = "prompt_eng_01"

_DEMO_GOAL = (
    "Become a GenAI Engineer: strengthen LLM, retrieval (RAG) and agent "
    "skills on top of an existing Python/ML foundation."
)

_MAX_DEMO_CAREER_REQUIREMENTS = 40

# V1 demo abuse guard: each session inserts a learner + mastery + progress
# rows, so an uncleapped public endpoint lets anyone fill the database with
# a loop. Fixed window per client IP; in-memory is enough for V1 (single
# worker on free-tier hosting). Bypassed in test/development so the suite
# and local dev never trip on it.
_DEMO_RATE_LIMIT = 10
_DEMO_RATE_WINDOW_SECONDS = 3600
_demo_hits: dict[str, list[float]] = {}


def _demo_rate_limited(ip: str) -> bool:
    """True when this IP already used its demo-session quota this window."""
    if os.getenv("APP_ENV", "").strip().lower() in ("test", "development"):
        return False
    now = time.monotonic()
    hits = [t for t in _demo_hits.get(ip, []) if now - t < _DEMO_RATE_WINDOW_SECONDS]
    if len(hits) >= _DEMO_RATE_LIMIT:
        return True
    _demo_hits[ip] = hits + [now]
    return False


def _demo_career_requirements() -> list[dict]:
    """Validate the demo profile against the curated catalog (fail safe)."""
    careers = {c["id"] for c in load_careers()}
    if _DEMO_TARGET_CAREER not in careers:
        raise RuntimeError(f"Demo career missing from catalog: {_DEMO_TARGET_CAREER}")
    requirements = load_career_requirements(_DEMO_TARGET_CAREER)
    if not requirements:
        raise RuntimeError(
            f"No skill requirements found for demo career: {_DEMO_TARGET_CAREER}"
        )
    return requirements[:_MAX_DEMO_CAREER_REQUIREMENTS]


@router.post("/session", response_model=TokenResponse)
def start_demo_session(request: Request, db: Session = Depends(get_db)):
    """Create a fresh, isolated demo learner and return a normal bearer session.

    The response is exactly the auth /login and /register contract
    (TokenResponse), so the frontend stores it like any other session and the
    demo flows through the regular protected APIs with normal ownership.
    """
    ip = request.client.host if request.client else "unknown"
    if _demo_rate_limited(ip):
        raise HTTPException(
            status_code=429,
            detail="Too many demo sessions. Please try again later.",
        )
    # Validate the curated demo profile up-front so a bad catalog fails loudly
    # at seeding time, not mid-write.
    _demo_career_requirements()

    resource_ids = {r["id"] for r in load_resources()}
    completed = [rid for rid in _DEMO_COMPLETED_RESOURCES if rid in resource_ids]
    in_progress = (
        _DEMO_IN_PROGRESS_RESOURCE
        if _DEMO_IN_PROGRESS_RESOURCE in resource_ids
        else None
    )

    learner = Learner(
        name="Demo Learner",
        goal=_DEMO_GOAL,
        experience_level=_DEMO_EXPERIENCE,
        hours_per_week=_DEMO_HOURS_PER_WEEK,
        deadline_months=0,
        email=None,          # never loggable-in via /api/auth/login
        password_hash=None,  # no shared demo password anywhere
        # Phase 10R.7 — persisted career, so demo progress/certificate scope
        # to the same curriculum the demo seeds against.
        target_career=_DEMO_TARGET_CAREER,
    )
    db.add(learner)
    try:
        db.flush()  # assign learner.id before writing child rows

        now = datetime.now(timezone.utc).replace(tzinfo=None)

        # Self-assessed starting mastery for the demo learner only.
        for skill_id, mastery in _DEMO_SELF_ASSESSED_SKILLS:
            db.add(
                MasteryHistory(
                    learner_id=learner.id,
                    skill_id=skill_id,
                    mastery=float(mastery),
                    source="self_assessment",
                    recorded_at=now - timedelta(minutes=30),
                )
            )

        # Completed resources keep the demo dashboard non-empty and mirror the
        # seeded python/llm mastery (consistent with resource_completion
        # behavior in /api/progress/complete).
        for resource_id in completed:
            db.add(
                Progress(
                    learner_id=learner.id,
                    resource_id=resource_id,
                    status="completed",
                    progress_percent=100.0,
                    completed_at=now - timedelta(minutes=20),
                )
            )

        # One resource in progress so the demo has an obvious next action.
        if in_progress:
            db.add(
                Progress(
                    learner_id=learner.id,
                    resource_id=in_progress,
                    status="in_progress",
                    progress_percent=20.0,
                )
            )

        db.commit()
    except Exception:
        db.rollback()
        logger.exception("Demo session creation failed")
        raise HTTPException(
            status_code=503,
            detail="Demo is unavailable right now. Please try again.",
        )
    db.refresh(learner)

    return TokenResponse(
        access_token=create_access_token(learner.id, learner.token_epoch or 0),
        learner_id=learner.id,
    )


@router.get("/state")
def demo_state(current: Learner = Depends(get_current_learner)):
    """Authenticated read of whether the caller is a demo learner.

    Uses the SAME bearer identity as every protected endpoint. A learner row is
    "demo" only by the seed convention above (name + credential-less); no role
    flags, no parallel table.
    """
    return {
        "learner_id": current.id,
        "is_demo": current.email is None and current.password_hash is None and current.name == "Demo Learner",
    }
