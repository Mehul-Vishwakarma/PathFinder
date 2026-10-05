"""Demo session — safe one-click demo for public visitors.

Isolated temporary SQLite databases (same mechanism as the other test
modules). Run under pytest OR plain python:
    python tests/test_demo_session.py

Covers:
  d1  POST /api/demo/session works without any prior registration
  d2  demo session returns the normal TokenResponse contract (bearer + id)
  d3  demo token works on protected endpoints (same auth machinery)
  d4  demo learner has no credentials (email/password NULL) — cannot log in
  d5  demo learner is seeded: mastery + progress rows exist (non-empty demo)
  d6  isolation: two demo sessions are distinct learners; neither can read
      the other's data (403) — normal ownership rules apply
  d7  repeatability: many sessions in a row all succeed with fresh state
  d8  demo data stays inside the demo learner (no rows leak to other users)
  d9  existing registration/login still works (regression)
  d10 demo state endpoint requires authentication (401 unauthenticated)
"""
import os
import sys
import tempfile
import uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest  # noqa: E402
from sqlalchemy import create_engine, event  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402

from app.db.database import Base  # noqa: E402
import app.models  # noqa: E402,F402  (register all models on Base)

_counter = {"n": 0}


def _make_fresh_db():
    fd, path = tempfile.mkstemp(prefix=f"demo-{uuid.uuid4().hex}-", suffix=".db")
    os.close(fd)
    engine = create_engine(
        f"sqlite:///{Path(path).as_posix()}",
        connect_args={"check_same_thread": False},
    )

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
    global _original_get_db
    from app.main import app
    from app.db.database import get_db

    if _original_get_db is None:
        app.dependency_overrides.pop(get_db, None)
    else:
        app.dependency_overrides[get_db] = _original_get_db
    _original_get_db = None


def _start_demo(client):
    r = client.post("/api/demo/session")
    assert r.status_code == 200, r.text
    body = r.json()
    return body["learner_id"], {"Authorization": f"Bearer {body['access_token']}"}


def _register_real(client):
    _counter["n"] += 1
    email = f"demo-test-{_counter['n']}-{uuid.uuid4().hex[:6]}@test.local"
    r = client.post("/api/auth/register", json={
        "email": email, "password": "password123", "name": "Real User",
    })
    assert r.status_code == 200, r.text
    body = r.json()
    return body["learner_id"], email, {"Authorization": f"Bearer {body['access_token']}"}


def test_d1_demo_session_without_registration():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    learner_id, headers = _start_demo(client)
    assert learner_id > 0 and headers["Authorization"].startswith("Bearer ")
    engine.dispose()
    path.unlink(missing_ok=True)
    print("d1 demo session starts with no registration: PASS")


def test_d2_demo_response_contract():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    r = client.post("/api/demo/session")
    body = r.json()
    assert body["token_type"] == "bearer"
    assert isinstance(body["access_token"], str) and len(body["access_token"]) > 20
    assert isinstance(body["learner_id"], int)
    engine.dispose()
    path.unlink(missing_ok=True)
    print("d2 demo returns normal TokenResponse contract: PASS")


def test_d3_demo_token_on_protected_endpoints():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, headers = _start_demo(client)
    assert client.get("/api/auth/me", headers=headers).status_code == 200
    assert client.get(f"/api/progress/dashboard/{lid}", headers=headers).status_code == 200
    r = client.post("/api/adaptation/recalculate", headers=headers,
                    json={"target_career": "genai_engineer"})
    assert r.status_code == 200, r.text
    assert r.json()["learner_id"] == lid
    engine.dispose()
    path.unlink(missing_ok=True)
    print("d3 demo token works through normal auth machinery: PASS")


def test_d4_demo_learner_has_no_credentials():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, _ = _start_demo(client)
    db = TestingSession()
    try:
        row = db.query(app.models.Learner).filter(app.models.Learner.id == lid).one()
        assert row.email is None and row.password_hash is None
        email = row.email
    finally:
        db.close()
    # A credential-less learner can never log in.
    if email is not None:
        r = client.post("/api/auth/login", json={"email": email, "password": "x"})
        assert r.status_code == 401
    engine.dispose()
    path.unlink(missing_ok=True)
    print("d4 demo learner credential-less (no shared password): PASS")


def test_d5_demo_state_is_seeded_not_empty():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, headers = _start_demo(client)

    dash = client.get(f"/api/progress/dashboard/{lid}", headers=headers)
    assert dash.status_code == 200, dash.text
    data = dash.json()
    assert data["total_resources"] >= 3
    assert data["completed_resources"] >= 2
    assert data["in_progress_resources"] >= 1
    assert len(data["skill_mastery"]) >= 4

    recalc = client.post("/api/adaptation/recalculate", headers=headers,
                         json={"target_career": "genai_engineer"})
    assert recalc.status_code == 200, recalc.text
    gaps = recalc.json()["skill_gaps"]
    assert len(gaps) > 0, "demo should show remaining skill gaps"
    engine.dispose()
    path.unlink(missing_ok=True)
    print("d5 demo seeded (progress + mastery + gaps): PASS")


def test_d6_demo_isolation_between_sessions():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid_a, ha = _start_demo(client)
    lid_b, hb = _start_demo(client)
    assert lid_a != lid_b

    # A cannot read B's data, and vice versa — normal ownership rules.
    for url in (f"/api/progress/{lid_b}", f"/api/progress/dashboard/{lid_b}",
                f"/api/profile/{lid_b}"):
        assert client.get(url, headers=ha).status_code == 403, url
        assert client.get(url, headers=hb).status_code == 200, url

    # A demo token from an earlier session cannot write into a later one.
    r = client.post("/api/progress/complete", headers=ha,
                    json={"learner_id": lid_b, "resource_id": "res-x"})
    assert r.status_code == 403, r.text
    engine.dispose()
    path.unlink(missing_ok=True)
    print("d6 demo sessions are isolated (403 cross-access): PASS")


def test_d7_demo_repeatability():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    seen = []
    for _ in range(5):
        lid, headers = _start_demo(client)
        seen.append(lid)
        assert client.get(f"/api/progress/dashboard/{lid}",
                          headers=headers).status_code == 200
    assert len(set(seen)) == 5, "each demo session must be a fresh learner"
    engine.dispose()
    path.unlink(missing_ok=True)
    print("d7 repeated demo sessions stay fresh and working: PASS")


def test_d8_demo_data_stays_inside_demo_learner():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    # Real user exists BEFORE the demo starts.
    rid, email, rh = _register_real(client)
    lid, _ = _start_demo(client)
    assert rid != lid

    db = TestingSession()
    try:
        for model in (app.models.MasteryHistory, app.models.Progress):
            demo_rows = db.query(model).filter(model.learner_id == lid).count()
            assert demo_rows > 0
            real_rows = db.query(model).filter(model.learner_id == rid).count()
            assert real_rows == 0, f"{model.__tablename__} leaked to real learner"
    finally:
        db.close()
    engine.dispose()
    path.unlink(missing_ok=True)
    print("d8 demo seeding never touches other learners: PASS")


def test_d9_existing_register_login_regression():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    rid, email, rh = _register_real(client)
    r = client.post("/api/auth/login", json={"email": email, "password": "password123"})
    assert r.status_code == 200, r.text
    assert r.json()["learner_id"] == rid
    assert client.get("/api/auth/me", headers=rh).json()["learner_id"] == rid
    engine.dispose()
    path.unlink(missing_ok=True)
    print("d9 register/login regression still green: PASS")


def test_d10_demo_state_requires_auth():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    r = client.get("/api/demo/state")
    assert r.status_code == 401, r.text
    lid, headers = _start_demo(client)
    r = client.get("/api/demo/state", headers=headers)
    assert r.status_code == 200 and r.json()["is_demo"] is True, r.text
    engine.dispose()
    path.unlink(missing_ok=True)
    print("d10 demo state endpoint is authenticated: PASS")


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
    print(f"{len(TESTS) - failed}/{len(TESTS)} demo session checks passed")
    sys.exit(1 if failed else 0)
