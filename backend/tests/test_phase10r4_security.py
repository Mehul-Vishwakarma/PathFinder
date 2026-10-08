"""Phase 10R.4 — minimum authentication and ownership security.

Isolated temporary SQLite databases (never backend/pathfinder.db). Run under
pytest OR plain python:
    python tests/test_phase10r4_security.py

Ownership policy under test:
  401 -> not authenticated (missing/malformed/expired/orphaned token)
  403 -> authenticated but operating on another learner's identity URL/body
  404 -> authenticated but guessing another learner's resource id (assessment)

Covers:
  t1  unauthenticated protected endpoint -> 401 (sweep)
  t2  invalid token (malformed / wrong signature / expired) -> 401
  t3  /me returns the authenticated learner
  t4  client learner_id override rejected (403) or ignored (operates as self)
  t5  assessment detail/result IDOR -> 404
  t6  assessment submission IDOR -> 404 with no state mutation
  t7  progress read/mutate IDOR -> 403
  t8  adaptation IDOR -> 403
  t9  AI context IDOR -> 403
  t10 token for a deleted learner -> 401
  t11 token carries no profile data (sub/iat/exp only)
  t12 password stored as bcrypt hash, never in API responses

Phase 10R.4A (secret hardening):
  t13 configured AUTH_SECRET_KEY signs/verifies a real learner identity
  t14 missing AUTH_SECRET_KEY outside dev/test -> AuthSecretError (fail closed)
  t15 no hardcoded fallback secret anywhere in executable auth configuration
"""
import json
import os
import sys
import tempfile
import uuid
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import create_engine, event  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402

from app.db.database import Base  # noqa: E402
import app.models  # noqa: E402,F401  (register all models on Base)
from app.api import auth as auth_module  # noqa: E402

_counter = {"n": 0}


@contextmanager
def _env(**overrides):
    """Temporarily set/unset environment variables (Phase 10R.4A).

    Keys whose value is None are REMOVED, so a test can prove the
    fail-closed path with AUTH_SECRET_KEY genuinely absent.
    """
    saved = {k: os.environ.get(k) for k in overrides}
    try:
        for key, value in overrides.items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value
        yield
    finally:
        for key, value in saved.items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value


def _make_fresh_db():
    """Create an isolated temp SQLite DB with FK enforcement ON, all tables."""
    fd, path = tempfile.mkstemp(prefix=f"p10r4-{uuid.uuid4().hex}-", suffix=".db")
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
    """Remove this module's get_db override so other test modules are unaffected."""
    global _original_get_db
    from app.main import app
    from app.db.database import get_db

    if _original_get_db is _NO_ORIGINAL or _original_get_db is None:
        app.dependency_overrides.pop(get_db, None)
    else:
        app.dependency_overrides[get_db] = _original_get_db
    _original_get_db = _NO_ORIGINAL


def _register(client, name="Learner"):
    """Register a fresh credentialed learner. Returns (learner_id, headers)."""
    _counter["n"] += 1
    email = f"p10r4-{_counter['n']}-{uuid.uuid4().hex[:6]}@test.local"
    r = client.post("/api/auth/register", json={
        "email": email,
        "password": "password123",
        "name": name,
        "target_career": "genai_engineer",
    })
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["token_type"] == "bearer" and body["access_token"]
    return body["learner_id"], {"Authorization": f"Bearer {body['access_token']}"}


BANK = {
    q["id"]: q
    for q in json.loads((Path(__file__).resolve().parent.parent / "data" / "assessments.json").read_text(encoding="utf-8"))
}


def _start_and_submit(client, headers, learner_id, skill_id="python"):
    """Start an attempt as the authenticated learner and submit it (all-correct)."""
    s = client.post("/api/assessment/start", headers=headers, json={
        "learner_id": learner_id, "skill_id": skill_id,
        "num_questions": 2, "target_career": "genai_engineer",
    })
    assert s.status_code == 200, s.text
    aid = s.json()["assessment_id"]
    answers = [
        {"question_id": q["question_id"],
         "selected_index": BANK[q["question_id"]]["correct_index"]}
        for q in s.json()["questions"]
    ]
    r = client.post("/api/assessment/submit", headers=headers, json={
        "assessment_id": aid, "answers": answers,
    })
    assert r.status_code == 200, r.text
    return aid


def _learner_endpoints(lid):
    return [
        ("GET", f"/api/profile/{lid}", None),
        ("GET", f"/api/progress/{lid}", None),
        ("GET", f"/api/progress/{lid}/skills", None),
        ("GET", f"/api/progress/dashboard/{lid}", None),
        ("GET", f"/api/progress/notifications/{lid}", None),
        ("GET", f"/api/progress/certificate/{lid}", None),
        ("POST", "/api/progress/activity", {"resource_id": "r1", "activity_type": "view"}),
        ("POST", "/api/progress/complete", {"resource_id": "r1"}),
        ("POST", "/api/assessment/start", {"skill_id": "python", "num_questions": 2}),
        ("POST", "/api/adaptation/recalculate", {"target_career": "genai_engineer"}),
        ("POST", "/api/ai/explain", {"target_career": "genai_engineer", "skill_id": "python"}),
        ("POST", "/api/ai/tutor", {"target_career": "genai_engineer", "question": "hi"}),
        ("GET", "/api/auth/me", None),
    ]


def test_1_unauthenticated_protected_endpoints_401():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, _ = _register(client)
    for method, url, payload in _learner_endpoints(lid):
        r = client.request(method, url, json=payload)
        assert r.status_code == 401, (method, url, r.status_code, r.text)
    engine.dispose()
    path.unlink(missing_ok=True)
    print("t1 unauthenticated protected endpoints -> 401: PASS")


def test_2_invalid_tokens_401():
    import jwt

    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, headers = _register(client)

    bad_tokens = {
        # malformed
        "not-a-token": "Bearer not-a-token",
        "empty": "Bearer ",
        # wrong signature (32+ byte key to avoid InsecureKeyLengthWarning — still the wrong key)
        "forged": "Bearer " + jwt.encode(
            {"sub": str(lid),
             "exp": int((datetime.now(timezone.utc) + timedelta(hours=1)).timestamp())},
            "wrong-secret-for-tests-00000000000000", algorithm="HS256"),
        # expired (correct secret, past exp)
        "expired": "Bearer " + jwt.encode(
            {"sub": str(lid),
             "exp": int((datetime.now(timezone.utc) - timedelta(hours=1)).timestamp())},
            auth_module.resolve_auth_secret(), algorithm="HS256"),
        # missing Bearer scheme entirely
        "no-scheme": None,
    }
    for name, auth in bad_tokens.items():
        h = {} if auth is None else {"Authorization": auth}
        r = client.get(f"/api/progress/{lid}", headers=h)
        assert r.status_code == 401, (name, r.status_code, r.text)
    # sanity: the real token still works
    assert client.get(f"/api/progress/{lid}", headers=headers).status_code == 200

    # login failures are generic 401s (no user enumeration)
    assert client.post("/api/auth/login",
                       json={"email": "nobody@test.local", "password": "password123"}).status_code == 401
    engine.dispose()
    path.unlink(missing_ok=True)
    print("t2 malformed/forged/expired tokens -> 401: PASS")


def test_3_me_returns_authenticated_learner():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid_a, ha = _register(client, "Learner A")
    lid_b, hb = _register(client, "Learner B")
    assert lid_a != lid_b
    assert client.get("/api/auth/me", headers=ha).json()["learner_id"] == lid_a
    assert client.get("/api/auth/me", headers=hb).json()["learner_id"] == lid_b
    assert client.get("/api/auth/me", headers=ha).json()["name"] == "Learner A"
    engine.dispose()
    path.unlink(missing_ok=True)
    print("t3 /me returns the authenticated learner: PASS")


def test_4_client_identity_override_rejected():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid_a, ha = _register(client, "Learner A")
    lid_b, _ = _register(client, "Learner B")

    # mismatched learner_id in body -> 403 on every mutating/scheduling route
    for url, payload in [
        ("/api/progress/activity", {"learner_id": lid_b, "resource_id": "r1", "activity_type": "view"}),
        ("/api/progress/complete", {"learner_id": lid_b, "resource_id": "r1"}),
        ("/api/assessment/start", {"learner_id": lid_b, "skill_id": "python", "num_questions": 2}),
        ("/api/adaptation/recalculate", {"learner_id": lid_b, "target_career": "genai_engineer"}),
        ("/api/ai/explain", {"learner_id": lid_b, "target_career": "genai_engineer", "skill_id": "python"}),
        ("/api/ai/tutor", {"learner_id": lid_b, "target_career": "genai_engineer", "question": "hi"}),
    ]:
        r = client.post(url, headers=ha, json=payload)
        assert r.status_code == 403, (url, r.status_code, r.text)

    # omitted learner_id -> server identity operates as A (never as B)
    r = client.post("/api/progress/complete", headers=ha, json={"resource_id": "res-x"})
    assert r.status_code == 200, r.text
    db = TestingSession()
    try:
        assert db.query(app.models.Progress).filter(
            app.models.Progress.learner_id == lid_b).count() == 0
        assert db.query(app.models.Progress).filter(
            app.models.Progress.learner_id == lid_a).count() == 1
    finally:
        db.close()
    engine.dispose()
    path.unlink(missing_ok=True)
    print("t4 mismatched learner_id -> 403, omitted -> operates as self: PASS")


def test_5_assessment_idor_404():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid_a, ha = _register(client, "Learner A")
    lid_b, hb = _register(client, "Learner B")
    aid_b = _start_and_submit(client, hb, lid_b)

    assert client.get(f"/api/assessment/{aid_b}", headers=ha).status_code == 404
    assert client.get(f"/api/assessment/{aid_b}/result", headers=ha).status_code == 404
    # owner still reads fine
    assert client.get(f"/api/assessment/{aid_b}", headers=hb).status_code == 200
    assert client.get(f"/api/assessment/{aid_b}/result", headers=hb).status_code == 200
    assert lid_a != lid_b
    engine.dispose()
    path.unlink(missing_ok=True)
    print("t5 cross-learner assessment read -> 404: PASS")


def test_6_assessment_submission_idor_no_mutation():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    _, ha = _register(client, "Learner A")
    lid_b, hb = _register(client, "Learner B")

    # B starts (but does not submit) an attempt on embeddings (no prior mastery).
    s = client.post("/api/assessment/start", headers=hb, json={
        "skill_id": "embeddings", "num_questions": 2, "target_career": "genai_engineer",
    })
    assert s.status_code == 200, s.text
    aid = s.json()["assessment_id"]

    # A attempts to submit B's assessment -> 404, attempt untouched.
    r = client.post("/api/assessment/submit", headers=ha, json={
        "assessment_id": aid,
        "answers": [{"question_id": q["question_id"], "selected_index": 0}
                    for q in s.json()["questions"]],
    })
    assert r.status_code == 404, (r.status_code, r.text)

    db = TestingSession()
    try:
        attempt = db.query(app.models.AssessmentAttempt).filter(
            app.models.AssessmentAttempt.id == aid).one()
        assert attempt.status == "started" and attempt.score is None
        assert db.query(app.models.MasteryHistory).filter(
            app.models.MasteryHistory.skill_id == "embeddings").count() == 0
        assert db.query(app.models.Progress).filter(
            app.models.Progress.learner_id == lid_b).count() == 0
    finally:
        db.close()
    engine.dispose()
    path.unlink(missing_ok=True)
    print("t6 cross-learner submit -> 404 with no state mutation: PASS")


def test_7_progress_idor():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid_a, ha = _register(client, "Learner A")
    lid_b, hb = _register(client, "Learner B")

    # B builds private progress.
    assert client.post("/api/progress/complete", headers=hb,
                       json={"resource_id": "res-secret"}).status_code == 200

    # A reads B's progress -> 403 everywhere.
    for url in (f"/api/progress/{lid_b}", f"/api/progress/{lid_b}/skills",
                f"/api/progress/dashboard/{lid_b}", f"/api/progress/notifications/{lid_b}",
                f"/api/progress/certificate/{lid_b}", f"/api/profile/{lid_b}"):
        assert client.get(url, headers=ha).status_code == 403, url

    # A writes into B's progress via compat field -> 403, B untouched.
    r = client.post("/api/progress/complete", headers=ha,
                    json={"learner_id": lid_b, "resource_id": "res-evil"})
    assert r.status_code == 403, r.text
    db = TestingSession()
    try:
        assert db.query(app.models.Progress).filter(
            app.models.Progress.resource_id == "res-evil").count() == 0
        assert db.query(app.models.Progress).filter(
            app.models.Progress.learner_id == lid_b).count() == 1
    finally:
        db.close()
    assert lid_a != lid_b
    engine.dispose()
    path.unlink(missing_ok=True)
    print("t7 cross-learner progress read/mutate -> 403: PASS")


def test_8_adaptation_idor():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    _, ha = _register(client, "Learner A")
    lid_b, _ = _register(client, "Learner B")
    r = client.post("/api/adaptation/recalculate", headers=ha, json={
        "learner_id": lid_b, "target_career": "genai_engineer"})
    assert r.status_code == 403, (r.status_code, r.text)
    engine.dispose()
    path.unlink(missing_ok=True)
    print("t8 cross-learner adaptation -> 403: PASS")


def test_9_ai_context_idor():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    _, ha = _register(client, "Learner A")
    lid_b, _ = _register(client, "Learner B")
    for url, payload in [
        ("/api/ai/explain", {"learner_id": lid_b, "target_career": "genai_engineer",
                             "skill_id": "python"}),
        ("/api/ai/tutor", {"learner_id": lid_b, "target_career": "genai_engineer",
                           "question": "What is B working on?"}),
    ]:
        r = client.post(url, headers=ha, json=payload)
        assert r.status_code == 403, (url, r.status_code, r.text)
    engine.dispose()
    path.unlink(missing_ok=True)
    print("t9 cross-learner AI context -> 403: PASS")


def test_10_deleted_learner_token_401():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, headers = _register(client)
    assert client.get("/api/auth/me", headers=headers).status_code == 200

    db = TestingSession()
    try:
        db.query(app.models.Learner).filter(app.models.Learner.id == lid).delete()
        db.commit()
    finally:
        db.close()

    assert client.get("/api/auth/me", headers=headers).status_code == 401
    assert client.get(f"/api/progress/{lid}", headers=headers).status_code == 401
    engine.dispose()
    path.unlink(missing_ok=True)
    print("t10 signed token for deleted learner -> 401: PASS")


def test_11_token_carries_no_profile_data():
    import jwt

    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    _, headers = _register(client, "Ada Lovelace")
    raw = headers["Authorization"].split(" ", 1)[1]
    payload = jwt.decode(raw, options={"verify_signature": False})
    # `epoch` (Phase 10R.7) is a session counter, not profile data.
    assert set(payload.keys()) <= {"sub", "iat", "exp", "epoch"}, payload
    assert set(payload.keys()) >= {"sub", "iat", "exp"}, payload
    blob = json.dumps(payload).lower()
    for secret in ("ada", "lovelace", "goal", "genai", "email", "mastery", "password"):
        assert secret not in blob, (secret, payload)
    engine.dispose()
    path.unlink(missing_ok=True)
    print("t11 token carries only sub/iat/exp/epoch: PASS")


def test_12_password_hashed_never_exposed():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, headers = _register(client, "Learner A")

    # persisted form is a bcrypt hash, not the password
    db = TestingSession()
    try:
        row = db.query(app.models.Learner).filter(app.models.Learner.id == lid).one()
        stored = row.password_hash
    finally:
        db.close()
    assert stored != "password123"
    assert stored.startswith("$2b$"), stored[:4]
    assert auth_module.verify_password("password123", stored)
    assert not auth_module.verify_password("wrongpass1", stored)

    # no API response leaks the hash or the password
    login = client.post("/api/auth/login",
                        json={"email": row.email, "password": "password123"})
    assert login.status_code == 200, login.text
    for body in (login.json(), client.get("/api/auth/me", headers=headers).json()):
        blob = json.dumps(body).lower()
        assert "password_hash" not in blob and "$2b$" not in blob, body
    engine.dispose()
    path.unlink(missing_ok=True)
    print("t12 bcrypt hash persisted, never in responses: PASS")


def test_13_configured_secret_round_trips_identity():
    """t13 — an explicitly configured secret signs and verifies a real identity."""
    import jwt

    configured = "test-only-" + uuid.uuid4().hex

    # An explicit AUTH_SECRET_KEY always wins, in any environment mode, and is
    # what a real deployment (APP_ENV unset/production) relies on.
    with _env(AUTH_SECRET_KEY=configured, APP_ENV="production"):
        assert auth_module.resolve_auth_secret() == configured
    with _env(AUTH_SECRET_KEY=configured, APP_ENV=None):
        assert auth_module.resolve_auth_secret() == configured

    # Token issued by the running app (module-level secret from the test
    # session) verifies as HS256 and resolves back to the learner identity.
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, headers = _register(client)
    issued = headers["Authorization"].split(" ", 1)[1]

    assert jwt.get_unverified_header(issued)["alg"] == "HS256"
    payload = jwt.decode(
        issued, auth_module.resolve_auth_secret(), algorithms=["HS256"])
    assert payload["sub"] == str(lid), payload
    assert set(payload) == {"sub", "iat", "exp", "epoch"}, payload
    assert payload["epoch"] == 0, payload
    assert auth_module.decode_access_token(issued) == lid
    assert client.get("/api/auth/me", headers=headers).json()["learner_id"] == lid

    # A token signed with the same configured secret decodes identically —
    # proving configured secrets keep working end to end.
    with _env(AUTH_SECRET_KEY=configured, APP_ENV="production"):
        manually = jwt.encode(
            {"sub": "4242",
             "exp": int((datetime.now(timezone.utc) + timedelta(hours=1)).timestamp())},
            auth_module.resolve_auth_secret(), algorithm="HS256")
        assert int(jwt.decode(
            manually, auth_module.resolve_auth_secret(), algorithms=["HS256"])["sub"]) == 4242

    engine.dispose()
    path.unlink(missing_ok=True)
    print("t13 configured AUTH_SECRET_KEY round-trips learner identity (HS256): PASS")


def test_14_missing_secret_fails_closed_outside_dev():
    """t14 — no secret and no development opt-in is a hard startup failure."""
    from app.api.auth import AuthSecretError

    # AUTH_SECRET_KEY removed AND no development opt-in → hard failure, for
    # every non-development mode (including the APP_ENV-unset default).
    for environment in (None, "", "production", "staging", "test", "PRODUCTION"):
        env = {"AUTH_SECRET_KEY": None}
        env["APP_ENV"] = environment
        with _env(**env):
            try:
                secret = auth_module.resolve_auth_secret()
            except AuthSecretError:
                pass
            else:
                raise AssertionError(
                    f"APP_ENV={environment!r} accepted a missing secret ({secret!r}) — "
                    "fail-open regression")

    # Blank/whitespace values are treated as missing, not as valid secrets.
    for blank in ("", "   ", "\t"):
        with _env(AUTH_SECRET_KEY=blank, APP_ENV="production"):
            try:
                auth_module.resolve_auth_secret()
            except AuthSecretError:
                pass
            else:
                raise AssertionError("a blank AUTH_SECRET_KEY was accepted as a secret")

    # Local development is the ONLY implicit fallback, and it is random,
    # non-hardcoded, and different on every resolution (not a known value).
    with _env(AUTH_SECRET_KEY=None, APP_ENV="development"):
        dev_a = auth_module.resolve_auth_secret()
        dev_b = auth_module.resolve_auth_secret()
    assert len(dev_a) >= 32 and dev_a != dev_b, (dev_a, dev_b)
    assert "dev-only-insecure-secret-change-me" not in dev_a
    print("t14 missing secret fails closed; dev-only ephemeral secret is random: PASS")


def test_15_no_hardcoded_fallback_secret_in_source():
    """t15 — the removed known secret appears nowhere in shipped code."""
    forbidden = "dev-only-insecure-secret-change-me"
    backend_dir = Path(__file__).resolve().parent.parent

    offenders = []
    for path in backend_dir.rglob("*.py"):
        if "venv" in path.parts:
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        # This test module necessarily names the string; skip its own check.
        if path.name == Path(__file__).name:
            continue
        if forbidden in text:
            offenders.append(str(path.relative_to(backend_dir)))
    assert not offenders, f"known fallback secret still present in: {offenders}"

    # And it is not reachable at runtime either.
    assert not hasattr(auth_module, "is_dev_secret")
    print("t15 no hardcoded fallback secret in executable configuration: PASS")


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
    print(f"{len(TESTS) - failed}/{len(TESTS)} Phase 10R.4 security checks passed")
    sys.exit(1 if failed else 0)
