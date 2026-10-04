"""Assessment engine — deterministic start/score/mastery-update (no LLM).

Phase 10R.3: the server owns authoritative assessment values. The client
submits answers only — never scores, mastery, or required-mastery bars.
"""
from __future__ import annotations

import json
from datetime import datetime as dt, timezone

from app.data_loader import load_career_requirements, load_careers, load_skills
from app.models.assessment import AssessmentAttempt
from app.models.mastery_history import MasteryHistory
from app.services.assessment.question_bank import get_questions_for_skill

# INTERVIEW: 30% prior + 70% fresh quiz — prior evidence still counts, but new
# demonstrated performance dominates so retakes after studying actually move mastery.
# Phase 10R.3: this is the ONE canonical assessment-mastery formula. Every
# assessment-derived mastery value flows through calculate_mastery() below.
BLEND_PRIOR = 0.3
BLEND_QUIZ = 0.7

# Phase 10R.3: server-side V1 default bar, used only when no authoritative
# career requirement covers the assessed skill (no target_career given, unknown
# skill-for-career). Never taken from client input.
DEFAULT_REQUIRED_MASTERY = 70.0


def _valid_skill_ids() -> set:
    try:
        return {s["id"] for s in load_skills()}
    except Exception:
        return set()


def resolve_required_mastery(skill_id: str, target_career: str | None = None) -> float:
    """Phase 10R.3: authoritative required-mastery source.

    Canonical source is backend/data/career_skills.json via
    load_career_requirements() — the same rows adaptation/recommendation use,
    so an assessment bar can never drift from the roadmap bar.

    - target_career given and known and covers skill_id -> that value.
    - target_career given but unknown -> ValueError (route maps to 404,
      consistent with adaptation/submit unknown-career handling).
    - otherwise (no career, or skill not required by that career) ->
      DEFAULT_REQUIRED_MASTERY server constant. Never client input.
    """
    if target_career:
        valid_careers = {c["id"] for c in load_careers()}
        if str(target_career) not in valid_careers:
            raise ValueError(f"Unknown target_career: {target_career}")
        for req in load_career_requirements(str(target_career)):
            if req["skill_id"] == str(skill_id):
                return float(req["required_mastery"])
    return float(DEFAULT_REQUIRED_MASTERY)


def calculate_percentage(correct: int, total: int) -> float:
    """Canonical score: exact correct count -> percentage. Server-side only."""
    if not total:
        return 0.0
    return round(correct / total * 100, 2)


def calculate_mastery(previous_mastery: float, percentage: float) -> float:
    """Canonical assessment-mastery blend. The ONLY formula that may produce
    assessment-derived mastery (source="quiz")."""
    new_mastery = round(BLEND_PRIOR * float(previous_mastery) + BLEND_QUIZ * float(percentage), 2)
    return max(0.0, min(new_mastery, 100.0))


def mastery_gaps(required_mastery: float, previous_mastery: float, new_mastery: float) -> dict:
    """Canonical gap/status derivation. Shared by submit and GET /result so
    both endpoints can never disagree."""
    req = float(required_mastery)
    prev = float(previous_mastery)
    new = float(new_mastery)
    return {
        "required_mastery": req,
        "gap_before": round(max(req - prev, 0.0), 2),
        "gap_after": round(max(req - new, 0.0), 2),
        "status": "ready" if new >= req else "needs_work",
    }


def start_assessment(db, learner_id: int, skill_id: str, num_questions: int,
                     target_career: str | None = None) -> tuple[AssessmentAttempt, list[dict]]:
    valid = _valid_skill_ids()
    if valid and skill_id not in valid:
        raise ValueError(f"Unknown skill_id: {skill_id}")
    questions = get_questions_for_skill(skill_id, num_questions, valid or None)
    if not questions:
        raise LookupError(f"No questions available for skill: {skill_id}")
    # Phase 10R.3: required bar is server-resolved, never client-supplied.
    required_mastery = resolve_required_mastery(skill_id, target_career)
    attempt = AssessmentAttempt(
        learner_id=learner_id,
        skill_id=skill_id,
        question_ids=json.dumps([q["id"] for q in questions]),
        required_mastery=required_mastery,
        status="started",
    )
    db.add(attempt)
    db.commit()
    db.refresh(attempt)
    return attempt, questions


def _previous_mastery(db, learner_id: int, skill_id: str) -> float:
    latest = (
        db.query(MasteryHistory)
        .filter(
            MasteryHistory.learner_id == learner_id,
            MasteryHistory.skill_id == skill_id,
        )
        .order_by(MasteryHistory.recorded_at.desc(), MasteryHistory.id.desc())
        .first()
    )
    return float(latest.mastery) if latest else 0.0


def _build_result(attempt: AssessmentAttempt, questions: list[dict], answers: dict) -> dict:
    correct = 0
    feedback = []
    for q in questions:
        selected = answers.get(q["id"])
        ok = selected == q["correct_index"]
        if ok:
            correct += 1
        feedback.append(
            {
                "question_id": q["id"],
                "correct": ok,
                "selected_index": selected,
                "correct_index": q["correct_index"],
                "explanation": q["explanation"],
            }
        )
    total = len(questions)
    percentage = calculate_percentage(correct, total)
    return {"correct": correct, "incorrect": total - correct, "total": total, "percentage": percentage, "feedback": feedback}


def submit_assessment(db, attempt: AssessmentAttempt, answers: list[dict]) -> dict:
    """Score a started attempt, blend mastery, record history. Idempotent: an
    already-submitted attempt returns its stored result without double-writing."""
    from app.services.assessment.question_bank import load_bank

    bank = {q["id"]: q for q in load_bank(_valid_skill_ids() or None)}
    questions = [bank[qid] for qid in attempt.question_id_list if qid in bank]
    if not questions:
        raise LookupError("Assessment questions no longer available in bank")

    clean: dict = {}
    for a in answers:
        qid = a.get("question_id")
        sel = a.get("selected_index")
        if qid not in bank or qid not in attempt.question_id_list:
            raise ValueError(f"Unknown question_id for this assessment: {qid}")
        if not isinstance(sel, int) or not (0 <= sel < len(bank[qid]["options"])):
            raise ValueError(f"selected_index out of range for {qid}")
        clean[qid] = sel  # INTERVIEW: last answer wins on duplicates — same as re-clicking an option in UI

    if attempt.status == "submitted":
        # INTERVIEW: recompute nothing — stored values make re-POST byte-identical and never double-append history
        # Phase 10R.3: resubmission returns the STORED numbers with empty
        # feedback (V1 persists outcomes, not answer sheets). The first POST
        # response carries per-question feedback exactly once; replays and
        # GET /result share stored_result_payload() so they can never skew.
        stored = stored_result_payload(attempt)
        stored["note"] = "already submitted — stored result returned"
        return stored

    scored = _build_result(attempt, questions, clean)
    pct = scored["percentage"]
    prev = _previous_mastery(db, attempt.learner_id, attempt.skill_id)
    new_mastery = calculate_mastery(prev, pct)

    db.add(
        MasteryHistory(
            learner_id=attempt.learner_id,
            skill_id=attempt.skill_id,
            mastery=new_mastery,
            source="quiz",
        )
    )
    attempt.status = "submitted"
    attempt.score = pct
    attempt.previous_mastery = prev
    attempt.new_mastery = new_mastery
    attempt.submitted_at = dt.now(timezone.utc).replace(tzinfo=None)
    db.commit()
    db.refresh(attempt)
    return _result_payload(attempt, pct, prev, new_mastery, questions, clean, resubmitted=False, feedback=scored["feedback"])


def stored_result_payload(attempt: AssessmentAttempt) -> dict:
    """Phase 10R.3: THE persisted-result reader. Replays stored columns only —
    never recalculates from request state. Shared by resubmitted POST /submit
    and GET /{id}/result so both return identical numbers.

    correct/incorrect are derived from the stored percentage over the
    persisted question snapshot (exact for V1 quiz sizes); feedback is []
    because V1 stores outcomes, not answer sheets.
    """
    total = len(attempt.question_id_list)
    pct = float(attempt.score or 0.0)
    prev = float(attempt.previous_mastery if attempt.previous_mastery is not None else 0.0)
    new = float(attempt.new_mastery if attempt.new_mastery is not None else pct)
    req = float(attempt.required_mastery if attempt.required_mastery is not None else DEFAULT_REQUIRED_MASTERY)
    correct = int(round(pct / 100 * total)) if total else 0
    payload = {
        "assessment_id": attempt.id,
        "learner_id": attempt.learner_id,
        "skill_id": attempt.skill_id,
        "correct": correct,
        "incorrect": total - correct,
        "total": total,
        "percentage": pct,
        "previous_mastery": round(prev, 2),
        "new_mastery": round(new, 2),
        "feedback": [],
    }
    payload.update(mastery_gaps(req, prev, new))
    return payload


def _result_payload(attempt, pct, prev, new_mastery, questions, answers, resubmitted, feedback=None) -> dict:
    from app.services.assessment.question_bank import load_bank

    if feedback is None:
        bank = {q["id"]: q for q in load_bank(_valid_skill_ids() or None)}
        qs = [bank[qid] for qid in attempt.question_id_list if qid in bank]
        feedback = [
            {
                "question_id": q["id"],
                "correct": answers.get(q["id"]) == q["correct_index"],
                "selected_index": answers.get(q["id"]),
                "correct_index": q["correct_index"],
                "explanation": q["explanation"],
            }
            for q in qs
        ]
    payload = {
        "assessment_id": attempt.id,
        "learner_id": attempt.learner_id,
        "skill_id": attempt.skill_id,
        "correct": sum(1 for f in feedback if f["correct"]),
        "incorrect": sum(1 for f in feedback if not f["correct"]),
        "total": len(feedback),
        "percentage": pct,
        "previous_mastery": round(prev, 2),
        "new_mastery": round(new_mastery, 2),
        "feedback": feedback,
    }
    req = float(attempt.required_mastery if attempt.required_mastery is not None else DEFAULT_REQUIRED_MASTERY)
    payload.update(mastery_gaps(req, prev, new_mastery))
    if resubmitted:
        payload["note"] = "already submitted — stored result returned"
    return payload
