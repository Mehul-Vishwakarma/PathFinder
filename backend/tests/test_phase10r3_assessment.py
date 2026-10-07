"""Phase 10R.3 — assessment integrity recovery.

Server owns authoritative assessment values; the client submits answers only.
Focused regression tests on isolated temporary SQLite databases (never
backend/pathfinder.db). Run under pytest OR plain python:
    python tests/test_phase10r3_assessment.py

Covers:
  t1  client-supplied required_mastery is ignored (server resolves)
  t2  authoritative bar resolved from career_skills.json; unknown career 404
  t3  fake score in submit payload is ignored (answers decide)
  t4  fake mastery in submit payload is ignored (server blend decides)
  t5  unknown question_id rejected deterministically (400)
  t6  duplicate submit replays stored result, never double-writes mastery
  t7  GET /result numbers equal the persisted submit numbers
  t8  completion writes MasteryHistory through the canonical blend
  t9  canonical calculation unit checks (no second formula allowed to drift)
"""
import json
import os
import sys
import tempfile
import uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import create_engine, event  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402

from app.db.database import Base  # noqa: E402
import app.models  # noqa: E402,F401  (register all models on Base)

BANK = {
    q["id"]: q
    for q in json.loads((Path(__file__).resolve().parent.parent / "data" / "assessments.json").read_text(encoding="utf-8"))
}

PROFILE = {
    "name": "Ada Lovelace",
    "target_career": "genai_engineer",
    "goal_description": "Become a GenAI engineer",
    "experience_level": "beginner",
    "skills": [{"skill_id": "python", "mastery": 40.0, "confidence": 0.8}],
    "hours_per_week": 12.0,
}


def _make_fresh_db():
    """Create an isolated temp SQLite DB with FK enforcement ON, all tables."""
    fd, path = tempfile.mkstemp(prefix=f"p10r3-{uuid.uuid4().hex}-", suffix=".db")
    os.close(fd)
    engine = create_engine(f"sqlite:///{Path(path).as_posix()}", connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def _fk_on(dbapi_conn, _rec):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    return engine, TestingSession, Path(path)


_original_get_db = None


def _build_client_with_db(TestingSession):
    global _original_get_db
    from fastapi.testclient import TestClient
    from app.main import app

    from app.db.database import get_db

    if _original_get_db is None:
        _original_get_db = app.dependency_overrides.get(get_db)

    def _override():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _override
    return TestClient(app, raise_server_exceptions=False)


def _restore_client_db():
    """Remove this module's get_db override so other test modules are unaffected."""
    from app.main import app
    from app.db.database import get_db

    if _original_get_db is None:
        app.dependency_overrides.pop(get_db, None)
    else:
        app.dependency_overrides[get_db] = _original_get_db


def _setup(client, tag="t3"):
    # Phase 10R.4: create WITH a credential; returns (learner_id, headers).
    _setup.counter += 1
    body = dict(PROFILE, email=f"p10r3-{tag}-{_setup.counter}@test.local", password="password123")
    r = client.post("/api/profile/create", json=body)
    assert r.status_code == 200, r.text
    return r.json()["learner_id"], {"Authorization": f"Bearer {r.json()['access_token']}"}


_setup.counter = 0


def _start(client, headers, learner_id, skill_id="python", n=2, career="genai_engineer", extra=None):
    body = {"learner_id": learner_id, "skill_id": skill_id, "num_questions": n}
    if career is not None:
        body["target_career"] = career
    if extra:
        body.update(extra)
    r = client.post("/api/assessment/start", json=body, headers=headers)
    return r


def _answers(start_body, correct=True):
    out = []
    for q in start_body["questions"]:
        ci = BANK[q["question_id"]]["correct_index"]
        n_opts = len(BANK[q["question_id"]]["options"])
        out.append({
            "question_id": q["question_id"],
            "selected_index": ci if correct else (ci + 1) % n_opts,
        })
    return out


def _attempt(TestingSession, assessment_id):
    db = TestingSession()
    try:
        return db.query(app.models.AssessmentAttempt).filter(
            app.models.AssessmentAttempt.id == assessment_id).first()
    finally:
        db.close()


def test_1_client_required_mastery_ignored():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, h = _setup(client)

    # Bogus low bar + career context -> server uses career_skills.json (70), not 5.
    r = _start(client, h, lid, career="genai_engineer", extra={"required_mastery": 5.0})
    assert r.status_code == 200, r.text
    assert _attempt(TestingSession, r.json()["assessment_id"]).required_mastery == 70.0

    # Bogus high bar, no career -> server V1 default (70), not 95.
    r2 = _start(client, h, lid, career=None, extra={"required_mastery": 95.0})
    assert r2.status_code == 200, r2.text
    assert _attempt(TestingSession, r2.json()["assessment_id"]).required_mastery == 70.0

    engine.dispose()
    path.unlink(missing_ok=True)
    print("t1 client required_mastery ignored, server value persisted: PASS")


def test_2_authoritative_bar_and_unknown_career():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, h = _setup(client)

    r = _start(client, h, lid, skill_id="llm_fundamentals", career="genai_engineer")
    assert r.status_code == 200, r.text
    assert _attempt(TestingSession, r.json()["assessment_id"]).required_mastery == 75.0

    r2 = _start(client, h, lid, skill_id="embeddings", career="genai_engineer")
    assert r2.status_code == 200, r.text
    assert _attempt(TestingSession, r2.json()["assessment_id"]).required_mastery == 65.0

    r3 = _start(client, h, lid, career="jedi_master")
    assert r3.status_code == 404, (r3.status_code, r3.text)

    engine.dispose()
    path.unlink(missing_ok=True)
    print("t2 career_skills.json bar resolved, unknown career 404: PASS")


def test_3_fake_score_ignored():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, h = _setup(client)

    start = _start(client, h, lid).json()
    r = client.post("/api/assessment/submit", headers=h, json={
        "assessment_id": start["assessment_id"],
        "answers": _answers(start, correct=False),
        # forged authority fields must not exist in the contract; even if sent they are ignored
        "score": 100, "percentage": 100.0, "passed": True,
    })
    assert r.status_code == 200, r.text
    assert r.json()["percentage"] == 0.0, r.json()

    engine.dispose()
    path.unlink(missing_ok=True)
    print("t3 fake score ignored, answers decide: PASS")


def test_4_fake_mastery_ignored():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, h = _setup(client)  # seeds python prev = 40.0

    start = _start(client, h, lid).json()
    r = client.post("/api/assessment/submit", headers=h, json={
        "assessment_id": start["assessment_id"],
        "answers": _answers(start, correct=True),
        "mastery": 100.0, "new_mastery": 100.0, "previous_mastery": 100.0,
    })
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["new_mastery"] == 82.0, body  # 0.3*40 + 0.7*100, not 100
    assert body["previous_mastery"] == 40.0, body

    engine.dispose()
    path.unlink(missing_ok=True)
    print("t4 fake mastery ignored, canonical blend decides: PASS")


def test_5_invalid_question_rejected():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, h = _setup(client)

    start = _start(client, h, lid).json()
    r = client.post("/api/assessment/submit", headers=h, json={
        "assessment_id": start["assessment_id"],
        "answers": [{"question_id": "not-a-real-question", "selected_index": 0}],
    })
    assert r.status_code == 400, (r.status_code, r.text)

    engine.dispose()
    path.unlink(missing_ok=True)
    print("t5 unknown question_id -> 400: PASS")


def test_6_duplicate_submit_replays_stored_result():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, h = _setup(client)

    start = _start(client, h, lid).json()
    first = client.post("/api/assessment/submit", headers=h, json={
        "assessment_id": start["assessment_id"],
        "answers": _answers(start, correct=True),
    }).json()
    assert first["percentage"] == 100.0, first

    # Second POST carries *different* (all-wrong) answers: stored numbers must win.
    second = client.post("/api/assessment/submit", headers=h, json={
        "assessment_id": start["assessment_id"],
        "answers": _answers(start, correct=False),
    })
    assert second.status_code == 200, second.text
    body = second.json()
    assert body["percentage"] == first["percentage"] == 100.0, body
    assert body["new_mastery"] == first["new_mastery"], body
    assert body["required_mastery"] == first["required_mastery"] == 70.0, body
    assert body["feedback"] == [], body  # V1 persists outcomes, not answer sheets

    db = TestingSession()
    try:
        n = db.query(app.models.MasteryHistory).filter(
            app.models.MasteryHistory.learner_id == lid,
            app.models.MasteryHistory.skill_id == "python",
            app.models.MasteryHistory.source == "quiz").count()
    finally:
        db.close()
    assert n == 1, f"duplicate submit double-wrote mastery history: {n}"

    engine.dispose()
    path.unlink(missing_ok=True)
    print("t6 resubmit replays stored result, no double mastery write: PASS")


def test_7_result_persistence_matches_submit():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, h = _setup(client)

    start = _start(client, h, lid).json()
    submitted = client.post("/api/assessment/submit", headers=h, json={
        "assessment_id": start["assessment_id"],
        "answers": _answers(start, correct=True),
    }).json()

    r = client.get(f"/api/assessment/{start['assessment_id']}/result", headers=h)
    assert r.status_code == 200, r.text
    got = r.json()
    for field in ("percentage", "required_mastery", "previous_mastery", "new_mastery",
                  "gap_before", "gap_after", "status", "correct", "incorrect", "total"):
        assert got[field] == submitted[field], (field, got[field], submitted[field])

    engine.dispose()
    path.unlink(missing_ok=True)
    print("t7 GET /result equals persisted submit numbers: PASS")


def test_8_mastery_update_through_canonical_blend():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, h = _setup(client)  # no embeddings history -> prev = 0.0

    start = _start(client, h, lid, skill_id="embeddings", n=3).json()
    res = client.post("/api/assessment/submit", headers=h, json={
        "assessment_id": start["assessment_id"],
        "answers": _answers(start, correct=True),
    }).json()
    assert res["new_mastery"] == 70.0, res  # 0.3*0 + 0.7*100

    db = TestingSession()
    try:
        row = db.query(app.models.MasteryHistory).filter(
            app.models.MasteryHistory.learner_id == lid,
            app.models.MasteryHistory.skill_id == "embeddings",
            app.models.MasteryHistory.source == "quiz").one()
        stored = float(row.mastery)
    finally:
        db.close()
    assert stored == 70.0, stored

    engine.dispose()
    path.unlink(missing_ok=True)
    print("t8 quiz completion writes canonical blend to mastery history: PASS")


def test_9_canonical_calculation_units():
    from app.services.assessment.assessment_service import (
        calculate_mastery,
        calculate_percentage,
        mastery_gaps,
        resolve_required_mastery,
    )

    assert calculate_percentage(2, 3) == 66.67
    assert calculate_percentage(0, 0) == 0.0
    assert calculate_mastery(30.0, 100.0) == 79.0
    assert calculate_mastery(30.0, 0.0) == 9.0
    assert calculate_mastery(0.0, 100.0) == 70.0
    gaps = mastery_gaps(75.0, 30.0, 79.0)
    assert gaps == {"required_mastery": 75.0, "gap_before": 45.0, "gap_after": 0.0, "status": "ready"}, gaps
    gaps2 = mastery_gaps(75.0, 30.0, 9.0)
    assert gaps2["gap_after"] == 66.0 and gaps2["status"] == "needs_work", gaps2

    assert resolve_required_mastery("python", "genai_engineer") == 70.0
    assert resolve_required_mastery("llm_fundamentals", "genai_engineer") == 75.0
    assert resolve_required_mastery("python", None) == 70.0  # server default, not client input
    try:
        resolve_required_mastery("python", "jedi_master")
    except ValueError:
        pass
    else:
        raise AssertionError("unknown career must raise ValueError (route maps to 404)")

    print("t9 canonical calculation units: PASS")


import pytest


@pytest.fixture(autouse=True)
def _restore_overrides():
    yield
    _restore_client_db()


TESTS = [v for k, v in sorted(globals().items()) if k.startswith("test_")]

if __name__ == "__main__":
    failed = 0
    for t in TESTS:
        try:
            t()
        except AssertionError as e:
            failed += 1
            print(f"{t.__name__}: FAIL — {e}")
    print(f"{len(TESTS) - failed}/{len(TESTS)} Phase 10R.3 assessment checks passed")
    sys.exit(1 if failed else 0)
