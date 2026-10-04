"""Phase 10R.2 — learner persistence + database correctness.

Focused regression tests on isolated temporary SQLite databases (never
backend/pathfinder.db). Run under pytest OR plain python:
    python tests/test_phase10r2_database.py

Covers:
  t1  POST /api/profile/create persists a real learner (learner_id is real)
  t2  profile round trip (create -> read -> values match)
  t3  invalid learner_id on learner-scoped endpoints -> 404
  t4  FK integrity: orphan learner-owned record rejected
  t5  fresh database end-to-end (empty DB -> app init -> profile -> flow)
  t6  two learners are isolated (A data != B data)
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


def _make_fresh_db():
    """Create an isolated temp SQLite DB with FK enforcement ON, all tables."""
    fd, path = tempfile.mkstemp(prefix=f"p10r2-{uuid.uuid4().hex}-", suffix=".db")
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


# ---------------------------------------------------------------------------
# t1 + t2: profile persistence + round trip (through the FastAPI layer)
# ---------------------------------------------------------------------------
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


PROFILE = {
    "name": "Ada Lovelace",
    "target_career": "genai_engineer",
    "goal_description": "Become a GenAI engineer",
    "experience_level": "beginner",
    "skills": [{"skill_id": "python", "mastery": 40.0, "confidence": 0.8}],
    "hours_per_week": 12.0,
}

_counter = {"_n": 0}


def _setup(client, tag="t"):
    """Phase 10R.4: profile/create WITH a credential so the learner can call
    protected endpoints. Returns (learner_id, auth_headers)."""
    _counter["_n"] += 1
    body = dict(PROFILE, email=f"p10r2-{tag}-{_counter['_n']}@test.local", password="password123")
    r = client.post("/api/profile/create", json=body)
    assert r.status_code == 200, r.text
    lid = r.json()["learner_id"]
    token = r.json()["access_token"]
    return lid, {"Authorization": f"Bearer {token}"}


def test_1_profile_create_persists_learner():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)

    r = client.post("/api/profile/create", json=PROFILE)
    assert r.status_code == 200, r.text
    body = r.json()
    learner_id = body.get("learner_id")
    assert isinstance(learner_id, int), body  # no learner_id = not persisted

    # The returned ID must correspond to a REAL row in the learners table.
    db = TestingSession()
    learner = db.query(app.models.Learner).filter(app.models.Learner.id == learner_id).first()
    assert learner is not None, "POST /profile/create did not persist the learner"
    assert learner.name == "Ada Lovelace"
    # Self-assessed skill seeded into mastery history
    mh = (
        db.query(app.models.MasteryHistory)
        .filter(app.models.MasteryHistory.learner_id == learner_id)
        .all()
    )
    assert any(m.skill_id == "python" and m.mastery == 40.0 for m in mh), mh
    db.close()

    engine.dispose()
    path.unlink(missing_ok=True)
    print("t1 profile create persists a real learner: PASS")


def test_2_profile_round_trip():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)

    learner_id, headers = _setup(client, "t2")

    r2 = client.get(f"/api/profile/{learner_id}", headers=headers)
    assert r2.status_code == 200, r2.text
    got = r2.json()
    assert got["learner_id"] == learner_id
    assert got["name"] == "Ada Lovelace"
    assert got["goal"] == "Become a GenAI engineer"
    assert got["experience_level"] == "beginner"
    assert got["hours_per_week"] == 12.0
    assert any(s["skill_id"] == "python" and s["mastery"] == 40.0 for s in got["skills"]), got

    # Phase 10R.4: another learner's id is not ours -> 403; no token -> 401.
    r3 = client.get("/api/profile/999999", headers=headers)
    assert r3.status_code == 403, r3.text
    r4 = client.get(f"/api/profile/{learner_id}")
    assert r4.status_code == 401, r4.text

    engine.dispose()
    path.unlink(missing_ok=True)
    print("t2 profile round trip matches values: PASS")


def test_3_invalid_learner_guard():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, headers = _setup(client, "t3")
    BAD = 9201  # arbitrary ID that is not the authenticated learner

    # Phase 10R.4: no token -> 401 on every learner-scoped endpoint.
    unauth = [
        ("POST", "/api/progress/activity", {"resource_id": "r1", "activity_type": "view"}),
        ("POST", "/api/progress/complete", {"resource_id": "r1"}),
        ("POST", "/api/assessment/start", {"skill_id": "python", "num_questions": 2}),
        ("POST", "/api/adaptation/recalculate", {"target_career": "genai_engineer"}),
        ("POST", "/api/ai/tutor", {"target_career": "genai_engineer", "question": "hi"}),
        ("GET", f"/api/progress/{lid}", None),
        ("GET", f"/api/progress/dashboard/{lid}", None),
        ("GET", f"/api/progress/notifications/{lid}", None),
        ("GET", f"/api/progress/certificate/{lid}", None),
        ("GET", f"/api/profile/{lid}", None),
    ]
    for method, url, payload in unauth:
        r = client.request(method, url, json=payload)
        assert r.status_code == 401, (method, url, r.status_code, r.text)

    # Authenticated but claiming another learner's id -> 403, never honored.
    mismatch = [
        ("POST", "/api/progress/activity", {"learner_id": BAD, "resource_id": "r1", "activity_type": "view"}),
        ("POST", "/api/progress/complete", {"learner_id": BAD, "resource_id": "r1"}),
        ("POST", "/api/assessment/start", {"learner_id": BAD, "skill_id": "python", "num_questions": 2}),
        ("POST", "/api/adaptation/recalculate", {"learner_id": BAD, "target_career": "genai_engineer"}),
        ("POST", "/api/ai/tutor", {"learner_id": BAD, "target_career": "genai_engineer", "question": "hi"}),
        ("GET", f"/api/progress/{BAD}", None),
        ("GET", f"/api/progress/dashboard/{BAD}", None),
        ("GET", f"/api/progress/notifications/{BAD}", None),
        ("GET", f"/api/progress/certificate/{BAD}", None),
        ("GET", f"/api/profile/{BAD}", None),
    ]
    for method, url, payload in mismatch:
        r = client.request(method, url, json=payload, headers=headers)
        assert r.status_code == 403, (method, url, r.status_code, r.text)

    # No orphan rows were created anywhere
    db = TestingSession()
    assert db.query(app.models.Progress).count() == 0
    assert db.query(app.models.AssessmentAttempt).count() == 0
    assert db.query(app.models.Activity).count() == 0
    db.close()

    engine.dispose()
    path.unlink(missing_ok=True)
    print("t3 unauthenticated -> 401, cross-learner -> 403 on every learner-scoped endpoint: PASS")


def test_4_fk_integrity_rejects_orphan():
    """Direct DB-level check: FK enforcement rejects a learner-owned row
    referencing a nonexistent learner (SQLite PRAGMA foreign_keys=ON)."""
    engine, TestingSession, path = _make_fresh_db()
    db = TestingSession()
    orphan = app.models.MasteryHistory(
        learner_id=424242,  # no such learner
        skill_id="python",
        mastery=50.0,
        source="quiz",
    )
    db.add(orphan)
    try:
        db.commit()
    except Exception as e:
        assert "FOREIGN KEY" in str(e).upper(), e
    else:
        raise AssertionError("SQLite accepted an orphan learner reference — FK enforcement is OFF")
    finally:
        db.rollback()
    assert db.query(app.models.MasteryHistory).count() == 0
    db.close()

    # Verify the app engine also enforces FKs (sqlite pragma listener)
    from app.db import database as app_db
    if app_db.DATABASE_URL.startswith("sqlite"):
        raw = app_db.engine.connect()
        val = raw.exec_driver_sql("PRAGMA foreign_keys").scalar()
        raw.close()
        assert val == 1, f"app engine FK pragma = {val}, expected 1"

    engine.dispose()
    path.unlink(missing_ok=True)
    print("t4 orphan learner reference rejected by FK enforcement: PASS")


def test_4b_assessment_fk_integrity_rejects_orphan():
    """AssessmentAttempt.learner_id has a real FK to learners.id — an attempt
    row must never be persisted for a nonexistent learner (Phase 10R.2A)."""
    engine, TestingSession, path = _make_fresh_db()
    db = TestingSession()
    orphan = app.models.AssessmentAttempt(
        learner_id=999999,  # no such learner
        skill_id="python",
        question_ids="[]",
        required_mastery=70.0,
        status="started",
    )
    db.add(orphan)
    try:
        db.commit()
    except Exception as e:
        assert "FOREIGN KEY" in str(e).upper(), e
    else:
        raise AssertionError("SQLite accepted an AssessmentAttempt with a nonexistent learner — FK enforcement is OFF")
    finally:
        db.rollback()
    assert db.query(app.models.AssessmentAttempt).count() == 0
    db.close()

    engine.dispose()
    path.unlink(missing_ok=True)
    print("t4b assessment attempt orphan learner reference rejected by FK: PASS")


def test_5_fresh_database_end_to_end():
    """Start from ZERO rows: init schema, create learner, run the flow."""
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)

    # database starts empty
    db = TestingSession()
    for model in [app.models.Learner, app.models.Progress, app.models.MasteryHistory,
                  app.models.AssessmentAttempt, app.models.Activity]:
        assert db.query(model).count() == 0, model.__tablename__
    db.close()

    # Phase 10R.4: credential-less demo create still persists, but protected
    # endpoints require auth — verify the boundary on the fresh DB.
    r = client.post("/api/profile/create", json=PROFILE)
    assert r.status_code == 200, r.text
    assert client.get(f"/api/progress/dashboard/{r.json()['learner_id']}").status_code == 401

    # Authenticated learner runs the full flow on the same fresh DB.
    learner_id, headers = _setup(client, "t5")
    assert client.get(f"/api/progress/dashboard/{learner_id}", headers=headers).status_code == 200
    r2 = client.post("/api/adaptation/recalculate",
                     json={"learner_id": learner_id, "target_career": "genai_engineer"},
                     headers=headers)
    assert r2.status_code == 200, r2.text
    assert r2.json()["learner_id"] == learner_id
    r3 = client.post("/api/progress/complete",
                     json={"learner_id": learner_id, "resource_id": "res-python-basics"},
                     headers=headers)
    assert r3.status_code == 200, r3.text

    db = TestingSession()
    assert db.query(app.models.Learner).filter(app.models.Learner.id == learner_id).count() == 1
    assert db.query(app.models.Progress).filter(app.models.Progress.learner_id == learner_id).count() == 1
    db.close()

    engine.dispose()
    path.unlink(missing_ok=True)
    print("t5 fresh empty database -> full learner flow works: PASS")


def test_6_two_learners_isolated():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)

    pa = dict(PROFILE, name="Learner A", email="p10r2-t6a@test.local", password="password123")
    pb = dict(PROFILE, name="Learner B", email="p10r2-t6b@test.local", password="password123",
              skills=[{"skill_id": "embeddings", "mastery": 90.0, "confidence": 0.9}])
    ra = client.post("/api/profile/create", json=pa).json()
    rb = client.post("/api/profile/create", json=pb).json()
    ida, ha = ra["learner_id"], {"Authorization": f"Bearer {ra['access_token']}"}
    idb, hb = rb["learner_id"], {"Authorization": f"Bearer {rb['access_token']}"}
    assert ida != idb

    ma = client.get(f"/api/profile/{ida}", headers=ha).json()
    mb = client.get(f"/api/profile/{idb}", headers=hb).json()
    assert ma["name"] == "Learner A" and mb["name"] == "Learner B"
    assert {s["skill_id"] for s in ma["skills"]} != {s["skill_id"] for s in mb["skills"]}

    # Phase 10R.4: cross-learner reads are rejected.
    assert client.get(f"/api/profile/{idb}", headers=ha).status_code == 403
    assert client.get(f"/api/profile/{ida}", headers=hb).status_code == 403

    # learner A completing a resource must not touch learner B
    client.post("/api/progress/complete", json={"learner_id": ida, "resource_id": "res-x"}, headers=ha)
    db = TestingSession()
    rows_b = db.query(app.models.Progress).filter(app.models.Progress.learner_id == idb).count()
    rows_a = db.query(app.models.Progress).filter(app.models.Progress.learner_id == ida).count()
    db.close()
    assert rows_a == 1 and rows_b == 0, (rows_a, rows_b)

    engine.dispose()
    path.unlink(missing_ok=True)
    print("t6 two independent learners stay isolated: PASS")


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
    print(f"{len(TESTS) - failed}/{len(TESTS)} Phase 10R.2 database checks passed")
    sys.exit(1 if failed else 0)
