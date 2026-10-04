from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_current_learner, require_learner, require_owned_attempt, require_self_or_404
from app.db.database import get_db
from app.models import Learner
from app.models.assessment import AssessmentAttempt
from app.schemas.assessment import (
    AssessmentDetailResponse,
    AssessmentResultResponse,
    AssessmentStartRequest,
    AssessmentStartResponse,
    AssessmentSubmitRequest,
    QuestionPublic,
)
from app.services.assessment.assessment_service import (
    start_assessment,
    stored_result_payload,
    submit_assessment,
)
from app.services.assessment.question_bank import load_bank
from app.data_loader import load_skills

router = APIRouter(prefix="/api/assessment", tags=["Assessment"])


def _public_questions(question_ids: list[str]) -> list[dict]:
    bank = {q["id"]: q for q in load_bank({s["id"] for s in load_skills()})}
    return [bank[qid] for qid in question_ids if qid in bank]


@router.post("/start", response_model=AssessmentStartResponse)
def start(
    request: AssessmentStartRequest,
    db: Session = Depends(get_db),
    current: Learner = Depends(get_current_learner),
):
    # INTERVIEW: 404s distinguish "skill doesn't exist" from "skill exists but has no quiz yet" — different fixes
    # Phase 10R.3: required bar is server-resolved from career_skills.json
    # (or the server V1 default); client input never sets it.
    # Phase 10R.4: learner identity is server-derived — a mismatched
    # client learner_id is rejected, never trusted.
    learner_id = require_self_or_404(request.learner_id, current)
    require_learner(db, learner_id)
    try:
        attempt, questions = start_assessment(
            db,
            learner_id=learner_id,
            skill_id=request.skill_id,
            num_questions=request.num_questions,
            target_career=request.target_career,
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e))
    return AssessmentStartResponse(
        assessment_id=attempt.id,
        learner_id=attempt.learner_id,
        skill_id=attempt.skill_id,
        num_questions=len(questions),
        questions=[
            QuestionPublic(
                question_id=q["id"],
                skill_id=q["skill_id"],
                question=q["question"],
                options=q["options"],
                difficulty=q["difficulty"],
            )
            for q in questions
        ],
    )


@router.post("/submit", response_model=AssessmentResultResponse)
def submit(
    request: AssessmentSubmitRequest,
    db: Session = Depends(get_db),
    current: Learner = Depends(get_current_learner),
):
    attempt = db.query(AssessmentAttempt).filter(AssessmentAttempt.id == request.assessment_id).first()
    if attempt is None:
        raise HTTPException(status_code=404, detail=f"Assessment not found: {request.assessment_id}")
    # Phase 10R.4: ownership — another learner's attempt reads as 404 and
    # nothing is mutated (submit path returns before any scoring write).
    require_owned_attempt(attempt.learner_id, current, request.assessment_id)
    try:
        result = submit_assessment(db, attempt, [a.model_dump() for a in request.answers])
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e))
    payload = {k: v for k, v in result.items() if k != "note"}
    # INTERVIEW: auto-trigger lives in the route (not the scoring service) — scoring stays pure/testable, orchestration stays here with adaptation
    if request.target_career:
        from app.services.adaptation.adaptation_service import recalculate

        try:
            payload["adaptation"] = recalculate(
                db,
                learner_id=attempt.learner_id,
                target_career=request.target_career,
                hours_per_week=request.hours_per_week,
            )
        except ValueError as e:
            raise HTTPException(status_code=404, detail=str(e))
    return AssessmentResultResponse(**payload)


@router.get("/{assessment_id}", response_model=AssessmentDetailResponse)
def get_assessment(
    assessment_id: int,
    db: Session = Depends(get_db),
    current: Learner = Depends(get_current_learner),
):
    attempt = db.query(AssessmentAttempt).filter(AssessmentAttempt.id == assessment_id).first()
    if attempt is None:
        raise HTTPException(status_code=404, detail=f"Assessment not found: {assessment_id}")
    require_owned_attempt(attempt.learner_id, current, assessment_id)
    questions = _public_questions(attempt.question_id_list)
    return AssessmentDetailResponse(
        assessment_id=attempt.id,
        learner_id=attempt.learner_id,
        skill_id=attempt.skill_id,
        status=attempt.status,
        # Phase 10R.3: persisted snapshot count, so detail and result agree
        # even if the bank later prunes a question.
        num_questions=len(attempt.question_id_list),
        questions=[
            QuestionPublic(
                question_id=q["id"],
                skill_id=q["skill_id"],
                question=q["question"],
                options=q["options"],
                difficulty=q["difficulty"],
            )
            for q in questions
        ],
        percentage=float(attempt.score) if attempt.score is not None else None,
        submitted_at=attempt.submitted_at.isoformat() if attempt.submitted_at else None,
    )


@router.get("/{assessment_id}/result", response_model=AssessmentResultResponse)
def get_result(
    assessment_id: int,
    db: Session = Depends(get_db),
    current: Learner = Depends(get_current_learner),
):
    # INTERVIEW: replay from stored columns — identical numbers on every GET; per-question
    # selections live only in the POST /submit response (V1 stores outcomes, not answer sheets)
    # Phase 10R.3: shares stored_result_payload() with the resubmit path —
    # one reader, so replay and GET can never disagree.
    attempt = db.query(AssessmentAttempt).filter(AssessmentAttempt.id == assessment_id).first()
    if attempt is None:
        raise HTTPException(status_code=404, detail=f"Assessment not found: {assessment_id}")
    require_owned_attempt(attempt.learner_id, current, assessment_id)
    if attempt.status != "submitted":
        raise HTTPException(status_code=400, detail="Result not available — assessment not submitted yet")
    return AssessmentResultResponse(**stored_result_payload(attempt))
