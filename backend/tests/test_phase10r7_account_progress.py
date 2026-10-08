"""Phase 10R.7 — account-scoped learning data and backend hardening.

Isolated temporary SQLite databases (never backend/pathfinder.db). Run under
pytest OR plain python:
    python tests/test_phase10r7_account_progress.py

Covers:
  p1  /health reports the database as reachable
  p2  register persists the target career and /me returns it
  p3  PATCH /api/profile/me persists career + hours; invalid career -> 400
  p4  passwords longer than 72 bytes are rejected at the schema (422),
      not a 500 from bcrypt
  p5  progress is scored against the LEARNER'S career curriculum — a resource
      outside that career does not count toward completion
  p6  a certificate is gated on the learner's own curriculum and names the
      learner's actual career
"""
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

_counter = {"n": 0}


def _make_fresh_db():
    """Isolated temp SQLite DB with FK enforcement ON and all tables."""
    fd, path = tempfile.mkstemp(prefix=f"p10r7-{uuid.uuid4().hex}-", suffix=".db")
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


_NO_ORIGINAL = object()
_original_get_db = _NO_ORIGINAL


def _build_client_with_db(TestingSession):
    global _original_get_db
    from fastapi.testclient import TestClient
    from app.main import app
    from app.db.database import get_db

    if _original_get_db is _NO_ORIGINAL:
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

    if _original_get_db is _NO_ORIGINAL or _original_get_db is None:
        app.dependency_overrides.pop(get_db, None)
    else:
        app.dependency_overrides[get_db] = _original_get_db
    _original_get_db = _NO_ORIGINAL


def _register(client, career="genai_engineer", password="password123"):
    _counter["n"] += 1
    email = f"p10r7-{_counter['n']}-{uuid.uuid4().hex[:6]}@test.local"
    r = client.post(
        "/api/auth/register",
        json={
            "email": email,
            "password": password,
            "target_career": career,
            "hours_per_week": 7,
        },
    )
    assert r.status_code == 200, r.text
    body = r.json()
    return body["learner_id"], {"Authorization": f"Bearer {body['access_token']}"}, email


def _curriculum_ids(career_id):
    from app.data_loader import load_career_requirements, load_resources

    skills = {row["skill_id"] for row in load_career_requirements(career_id)}
    return [r["id"] for r in load_resources() if r.get("skill_id") in skills]


def test_p1_health_checks_database():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    body = client.get("/health")
    assert body.status_code == 200, body.text
    payload = body.json()
    assert payload["status"] == "healthy" and payload["database"] == "ok"
    engine.dispose()
    path.unlink(missing_ok=True)
    print("p1 /health reports the database reachable: PASS")


def test_p2_register_persists_career():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, headers, _ = _register(client, career="data_scientist")

    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200, me.text
    assert me.json()["target_career"] == "data_scientist"
    assert me.json()["hours_per_week"] == 7

    db = TestingSession()
    try:
        row = db.query(app.models.Learner).filter(app.models.Learner.id == lid).one()
        assert row.target_career == "data_scientist"
        assert row.hours_per_week == 7.0
    finally:
        db.close()
    engine.dispose()
    path.unlink(missing_ok=True)
    print("p2 register persists target career + study hours: PASS")


def test_p3_patch_me_persists_goal():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, headers, _ = _register(client)

    r = client.patch(
        "/api/profile/me",
        headers=headers,
        json={"target_career": "ml_engineer", "hours_per_week": 20},
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["target_career"] == "ml_engineer" and body["hours_per_week"] == 20

    # Survives a fresh read (persisted, not request-scoped).
    me = client.get("/api/auth/me", headers=headers).json()
    assert me["target_career"] == "ml_engineer" and me["hours_per_week"] == 20

    # A career outside the curated catalog is rejected with 400.
    bad = client.patch(
        "/api/profile/me", headers=headers, json={"target_career": "jedi_master"}
    )
    assert bad.status_code == 400, bad.text
    # And an unauthenticated edit is rejected.
    assert client.patch(
        "/api/profile/me", json={"hours_per_week": 5}
    ).status_code == 401
    engine.dispose()
    path.unlink(missing_ok=True)
    print("p3 PATCH /api/profile/me persists goal, rejects bad career + anon: PASS")


def test_p4_password_byte_cap_is_422_not_500():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    _lid, _headers, email = _register(client)

    # 20 emoji = 80 UTF-8 bytes (over bcrypt's 72), only 20 characters.
    too_long = "\U0001F600" * 20
    r = client.post(
        "/api/auth/register",
        json={"email": f"x-{uuid.uuid4().hex[:6]}@test.local", "password": too_long},
    )
    assert r.status_code == 422, (r.status_code, r.text)

    # Login with an over-long password is also a validation error, not a 500.
    r = client.post("/api/auth/login", json={"email": email, "password": "a" * 73})
    assert r.status_code == 422, (r.status_code, r.text)

    # A password exactly at the byte limit still works end to end.
    r = client.post(
        "/api/auth/register",
        json={"email": f"ok-{uuid.uuid4().hex[:6]}@test.local", "password": "a" * 72},
    )
    assert r.status_code == 200, r.text
    engine.dispose()
    path.unlink(missing_ok=True)
    print("p4 >72-byte passwords are 422; exactly 72 still works: PASS")


def test_p5_progress_scoped_to_learner_career():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, headers, _ = _register(client, career="data_scientist")
    curriculum = set(_curriculum_ids("data_scientist"))
    assert curriculum, "data_scientist should map to at least one resource"

    # Completing a resource that is NOT part of this career must not count.
    outside = next(rid for rid in _curriculum_ids("genai_engineer") if rid not in curriculum)
    assert client.post(
        "/api/progress/complete", headers=headers, json={"resource_id": outside}
    ).status_code == 200

    p = client.get(f"/api/progress/{lid}", headers=headers).json()
    assert p["total_resources"] == len(curriculum), p
    assert p["completed_resources"] == 0, p
    assert p["overall_progress"] == 0.0, p

    # Completing an in-curriculum resource does count.
    inside = sorted(curriculum)[0]
    assert client.post(
        "/api/progress/complete", headers=headers, json={"resource_id": inside}
    ).status_code == 200
    p = client.get(f"/api/progress/{lid}", headers=headers).json()
    assert p["completed_resources"] == 1, p
    assert abs(p["overall_progress"] - (1 / len(curriculum) * 100)) < 0.01, p
    engine.dispose()
    path.unlink(missing_ok=True)
    print("p5 progress counts only the learner's career resources: PASS")


def test_p6_certificate_gated_on_learner_career():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, headers, _ = _register(client, career="data_scientist")
    curriculum = sorted(_curriculum_ids("data_scientist"))

    # Not everything complete -> 403, and no certificate id leaks.
    client.post(
        "/api/progress/complete", headers=headers, json={"resource_id": curriculum[0]}
    )
    partial = client.get(f"/api/progress/certificate/{lid}", headers=headers)
    assert partial.status_code == 403, (partial.status_code, partial.text)
    assert "Data Scientist" in partial.json()["detail"], partial.text

    # Complete the whole curriculum -> 200, named for the learner's career.
    for rid in curriculum:
        assert client.post(
            "/api/progress/complete", headers=headers, json={"resource_id": rid}
        ).status_code == 200
    cert = client.get(f"/api/progress/certificate/{lid}", headers=headers)
    assert cert.status_code == 200, (cert.status_code, cert.text)
    body = cert.json()
    assert body["target_career"] == "Data Scientist", body
    assert body["completion_percent"] == 100.0, body
    engine.dispose()
    path.unlink(missing_ok=True)
    print("p6 certificate is gated on and named for the learner's career: PASS")


import pytest  # noqa: E402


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
            print(f"{t.__name__}: FAIL - {e}")
    print(f"{len(TESTS) - failed}/{len(TESTS)} Phase 10R.7 checks passed")
    sys.exit(1 if failed else 0)
