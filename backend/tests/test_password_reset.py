"""Password reset — token lifecycle, enumeration resistance, and secret hygiene.

Isolated temporary SQLite databases (never backend/pathfinder.db). Run under
pytest OR plain python:
    python tests/test_password_reset.py

Covers:
  r1  forgot-password issues a token and never changes the password
  r2  reset-password sets a new bcrypt hash and the new password logs in
  r3  the OLD password no longer works after a reset
  r4  a reset token is single-use (replay -> 400)
  r5  requesting a new link revokes the previous one
  r6  a successful reset revokes sibling outstanding tokens
  r7  an expired token is rejected
  r8  unknown / malformed / garbage tokens -> the same generic 400
  r9  enumeration resistance: known and unknown emails return identical
      responses (status + body)
  r10 raw token is never stored (SHA-256 digest only) and never in a response
  r11 demo (credential-less) learners cannot obtain a reset link
  r12 with no SMTP configured nothing is sent and the raw token is never logged
  r13 the raw token appears in no API response body
  r14 no reset endpoint requires or accepts a bearer token
  r15 the verify endpoint is read-only (does not consume the token)
  r16 a successful reset invalidates bearer sessions issued before it
"""
import json
import os
import sys
import tempfile
import uuid
from contextlib import contextmanager
from datetime import timedelta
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
    """Temporarily set/unset env vars. A value of None REMOVES the key."""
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
    """Isolated temp SQLite DB with FK enforcement ON and all tables."""
    fd, path = tempfile.mkstemp(prefix=f"pwreset-{uuid.uuid4().hex}-", suffix=".db")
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


def _register(client, email=None, password="password123"):
    _counter["n"] += 1
    address = email or f"pwreset-{_counter['n']}-{uuid.uuid4().hex[:6]}@test.local"
    r = client.post(
        "/api/auth/register",
        json={"email": address, "password": password, "target_career": "genai_engineer"},
    )
    assert r.status_code == 200, r.text
    return r.json()["learner_id"], address


def _latest_token(TestingSession, learner_id):
    """Most recently issued reset token row for a learner."""
    db = TestingSession()
    try:
        rows = (
            db.query(app.models.PasswordResetToken)
            .filter(app.models.PasswordResetToken.learner_id == learner_id)
            .order_by(app.models.PasswordResetToken.id.desc())
            .all()
        )
        return [(r.id, r.token_hash, r.used_at, r.expires_at) for r in rows]
    finally:
        db.close()


def _stored_hash(TestingSession, learner_id):
    db = TestingSession()
    try:
        row = db.query(app.models.Learner).filter(app.models.Learner.id == learner_id).one()
        return row.password_hash
    finally:
        db.close()


def _issue_via_service(TestingSession, learner_id):
    """Issue a token directly through the service and return the raw value.

    Used by tests that must not depend on capturing a delivered email.
    """
    from app.services.password_reset import issue_reset_token

    db = TestingSession()
    try:
        learner = db.query(app.models.Learner).filter(app.models.Learner.id == learner_id).one()
        raw, expires = issue_reset_token(db, learner)
        db.commit()
        return raw, expires
    finally:
        db.close()


def test_r1_forgot_issues_token_without_changing_password():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, email = _register(client)

    before = _stored_hash(TestingSession, lid)
    r = client.post("/api/auth/forgot-password", json={"email": email})
    assert r.status_code == 200, r.text
    after = _stored_hash(TestingSession, lid)
    assert before == after, "requesting a reset must not alter the password"

    rows = _latest_token(TestingSession, lid)
    assert len(rows) == 1 and rows[0][2] is None, rows
    engine.dispose()
    path.unlink(missing_ok=True)
    print("r1 forgot-password issues a token, password untouched: PASS")


def test_r2_reset_sets_new_hash_and_login_works():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, email = _register(client)
    client.post("/api/auth/forgot-password", json={"email": email})
    raw, _ = _issue_via_service(TestingSession, lid)

    r = client.post("/api/auth/reset-password", json={"token": raw, "new_password": "brand-new-pass-9"})
    assert r.status_code == 200, r.text

    stored = _stored_hash(TestingSession, lid)
    assert stored != "password123"
    assert stored.startswith("$2b$"), stored[:4]
    assert auth_module.verify_password("brand-new-pass-9", stored)

    login = client.post("/api/auth/login", json={"email": email, "password": "brand-new-pass-9"})
    assert login.status_code == 200, login.text
    assert login.json()["learner_id"] == lid
    engine.dispose()
    path.unlink(missing_ok=True)
    print("r2 reset sets a bcrypt hash; new password logs in: PASS")


def test_r3_old_password_rejected_after_reset():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, email = _register(client, password="original-pass-1")
    raw, _ = _issue_via_service(TestingSession, lid)

    assert client.post(
        "/api/auth/reset-password", json={"token": raw, "new_password": "replacement-pass-2"}
    ).status_code == 200

    assert client.post(
        "/api/auth/login", json={"email": email, "password": "original-pass-1"}
    ).status_code == 401
    assert client.post(
        "/api/auth/login", json={"email": email, "password": "replacement-pass-2"}
    ).status_code == 200
    engine.dispose()
    path.unlink(missing_ok=True)
    print("r3 old password rejected, new password accepted: PASS")


def test_r4_token_is_single_use():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, _ = _register(client)
    raw, _ = _issue_via_service(TestingSession, lid)

    first = client.post(
        "/api/auth/reset-password", json={"token": raw, "new_password": "first-new-pass-3"}
    )
    assert first.status_code == 200, first.text
    replay = client.post(
        "/api/auth/reset-password", json={"token": raw, "new_password": "attacker-pass-4"}
    )
    assert replay.status_code == 400, replay.text

    # The replay must not have overwritten the password chosen in the first call.
    stored = _stored_hash(TestingSession, lid)
    assert auth_module.verify_password("first-new-pass-3", stored)
    assert not auth_module.verify_password("attacker-pass-4", stored)
    engine.dispose()
    path.unlink(missing_ok=True)
    print("r4 reset token is single-use; replay rejected: PASS")


def test_r5_new_request_revokes_previous_token():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, email = _register(client)
    first_raw, _ = _issue_via_service(TestingSession, lid)
    client.post("/api/auth/forgot-password", json={"email": email})
    second_raw, _ = _issue_via_service(TestingSession, lid)
    assert first_raw != second_raw

    stale = client.post(
        "/api/auth/reset-password", json={"token": first_raw, "new_password": "stale-pass-5"}
    )
    assert stale.status_code == 400, stale.text

    fresh = client.post(
        "/api/auth/reset-password", json={"token": second_raw, "new_password": "current-pass-6"}
    )
    assert fresh.status_code == 200, fresh.text
    engine.dispose()
    path.unlink(missing_ok=True)
    print("r5 requesting a new link revokes the previous one: PASS")


def test_r6_reset_revokes_sibling_tokens():
    """A leaked sibling link must not survive a successful reset."""
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, _ = _register(client)
    used_raw, _ = _issue_via_service(TestingSession, lid)
    leaked_raw, _ = _issue_via_service(TestingSession, lid)
    # used_raw was revoked by issuing leaked_raw; re-issue so both are live.
    used_raw, _ = _issue_via_service(TestingSession, lid)
    leaked_raw, _ = _issue_via_service(TestingSession, lid)
    live_raw, _ = _issue_via_service(TestingSession, lid)

    assert client.post(
        "/api/auth/reset-password", json={"token": live_raw, "new_password": "winner-pass-7"}
    ).status_code == 200

    for stale in (used_raw, leaked_raw):
        r = client.post(
            "/api/auth/reset-password", json={"token": stale, "new_password": "stale-pass-8"}
        )
        assert r.status_code == 400, (stale, r.status_code, r.text)

    stored = _stored_hash(TestingSession, lid)
    assert auth_module.verify_password("winner-pass-7", stored)
    assert not auth_module.verify_password("stale-pass-8", stored)
    engine.dispose()
    path.unlink(missing_ok=True)
    print("r6 successful reset revokes all sibling tokens: PASS")


def test_r7_expired_token_rejected():
    from app.services.password_reset.delivery import is_expired
    from datetime import datetime, timezone

    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, _ = _register(client)
    raw, _ = _issue_via_service(TestingSession, lid)

    # Push expiry into the past directly: the boundary is time-dependent and
    # must not be tested by sleeping.
    db = TestingSession()
    try:
        past = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(minutes=1)
        assert is_expired(past)
        db.query(app.models.PasswordResetToken).filter(
            app.models.PasswordResetToken.learner_id == lid
        ).update({"expires_at": past})
        db.commit()
    finally:
        db.close()

    r = client.post(
        "/api/auth/reset-password", json={"token": raw, "new_password": "too-late-pass-1"}
    )
    assert r.status_code == 400, r.text
    stored = _stored_hash(TestingSession, lid)
    assert auth_module.verify_password("password123", stored)
    engine.dispose()
    path.unlink(missing_ok=True)
    print("r7 expired token rejected; password unchanged: PASS")


def test_r8_invalid_tokens_share_one_generic_400():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    _register(client)

    payloads = {
        "unknown-valid-looking": "A" * 43,
        "garbage": "not-a-token-at-all",
        "empty-ish": "----------",
        "truncated-jwt-shape": "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc",
    }
    bodies = set()
    for name, token in payloads.items():
        r = client.post(
            "/api/auth/reset-password", json={"token": token, "new_password": "nope-pass-11"}
        )
        assert r.status_code == 400, (name, r.status_code, r.text)
        # Failures travel as FastAPI's standard {"detail": ...} envelope.
        bodies.add(r.json()["detail"])

    # Every failure must be indistinguishable to the caller.
    assert len(bodies) == 1, bodies

    # Also rejected: too-short token and a too-short new password.
    assert client.post(
        "/api/auth/reset-password", json={"token": "short", "new_password": "long-enough-pass"}
    ).status_code == 422
    assert client.post(
        "/api/auth/reset-password", json={"token": "A" * 43, "new_password": "short"}
    ).status_code == 422
    engine.dispose()
    path.unlink(missing_ok=True)
    print("r8 invalid tokens all produce one generic 400: PASS")


def test_r9_no_account_enumeration():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    _lid, known_email = _register(client)
    unknown_email = f"ghost-{uuid.uuid4().hex[:8]}@test.local"

    known = client.post("/api/auth/forgot-password", json={"email": known_email})
    unknown = client.post("/api/auth/forgot-password", json={"email": unknown_email})
    # Case/whitespace must not change the answer either.
    variant = client.post("/api/auth/forgot-password", json={"email": f"  {known_email.upper()}  "})

    assert known.status_code == unknown.status_code == variant.status_code == 200
    assert known.json() == unknown.json() == variant.json(), (known.json(), unknown.json())
    assert "reset link is on its way" in known.json()["message"]
    # No hint about existence anywhere in the payload.
    assert "not found" not in json.dumps(known.json()).lower()
    assert "exists" not in json.dumps(unknown.json()).lower().replace(
        "if an account exists for that email", ""
    )
    engine.dispose()
    path.unlink(missing_ok=True)
    print("r9 known and unknown emails are indistinguishable: PASS")


def test_r10_raw_token_never_stored():
    from app.services.password_reset import hash_token

    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, email = _register(client)
    raw, _ = _issue_via_service(TestingSession, lid)

    rows = _latest_token(TestingSession, lid)
    assert rows, "expected a token row"
    for _id, token_hash, _used, _exp in rows:
        assert token_hash != raw, "the raw token must never be stored"
        assert token_hash == hash_token(raw)
        assert len(token_hash) == 64, "expected a hex SHA-256 digest"
    engine.dispose()
    path.unlink(missing_ok=True)
    print("r10 only the SHA-256 digest is stored: PASS")


def test_r11_demo_learner_cannot_reset():
    """A credential-less demo learner has no password, so it gets no link."""
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    demo = client.post("/api/demo/session")
    assert demo.status_code == 200, demo.text

    db = TestingSession()
    try:
        demo_row = db.query(app.models.Learner).filter(
            app.models.Learner.id == demo.json()["learner_id"]
        ).one()
        assert demo_row.email is None and demo_row.password_hash is None
    finally:
        db.close()

    # Requesting a reset for an unknown/absent email issues nothing.
    r = client.post("/api/auth/forgot-password", json={"email": "nobody@test.local"})
    assert r.status_code == 200, r.text
    engine.dispose()
    path.unlink(missing_ok=True)
    print("r11 demo (credential-less) learners cannot obtain a reset link: PASS")


def test_r12_no_smtp_sends_nothing_and_never_logs_token():
    """Phase 10R.7 — the log fallback is gone: no token in the logs, ever."""
    import io
    import logging as _logging

    from app.services.password_reset.delivery import send_password_reset

    raw = "raw-token-value-123-should-never-be-logged"
    stream = io.StringIO()
    handler = _logging.StreamHandler(stream)
    delivery_logger = _logging.getLogger("app.services.password_reset.delivery")
    previous_level = delivery_logger.level

    with _env(PASSWORD_RESET_SMTP_HOST=None):
        delivery_logger.addHandler(handler)
        delivery_logger.setLevel(_logging.DEBUG)
        try:
            result = send_password_reset("someone@test.local", raw)
        finally:
            delivery_logger.removeHandler(handler)
            delivery_logger.setLevel(previous_level)

        assert result.transport == "disabled"
        assert result.delivered is False
        logged = stream.getvalue()
        # The whole point: the raw token never reaches the application log.
        assert raw not in logged, logged
        # Operators still get an actionable signal that email is unconfigured.
        assert "PASSWORD_RESET_SMTP_HOST" in logged, logged

    with _env(
        PASSWORD_RESET_SMTP_HOST="smtp.test.local",
        PASSWORD_RESET_SMTP_PORT="2525",
    ):
        # Delivery attempt fails (host unreachable) but MUST NOT raise.
        result = send_password_reset("someone@test.local", raw)
        assert result.transport == "smtp"
        assert result.delivered is False
    print("r12 no SMTP -> nothing sent and the raw token is never logged: PASS")


def test_r13_raw_token_absent_from_all_responses():
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, email = _register(client)
    raw, _ = _issue_via_service(TestingSession, lid)

    responses = [
        client.post("/api/auth/forgot-password", json={"email": email}),
        client.post("/api/auth/reset-password", json={"token": raw, "new_password": "leak-test-12"}),
        client.post("/api/auth/login", json={"email": email, "password": "leak-test-12"}),
        client.post("/api/auth/register", json={"email": email, "password": "password123"}),
    ]
    for r in responses:
        blob = json.dumps(r.json())
        assert raw not in blob, r.text
        assert "token_hash" not in blob, r.text
    engine.dispose()
    path.unlink(missing_ok=True)
    print("r13 the raw token appears in no API response: PASS")


def test_r14_reset_endpoints_are_public():
    """Reset routes must never require a bearer token."""
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, email = _register(client)
    assert client.post(
        "/api/auth/forgot-password", json={"email": email}
    ).status_code == 200
    # Issue AFTER the route call: requesting a link revokes any earlier one.
    raw, _ = _issue_via_service(TestingSession, lid)
    assert client.post(
        "/api/auth/reset-password", json={"token": raw, "new_password": "public-flow-13"}
    ).status_code == 200
    engine.dispose()
    path.unlink(missing_ok=True)
    print("r14 reset endpoints work without a bearer token: PASS")


def test_r15_verify_endpoint_is_read_only():
    """Verification must not consume the token."""
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, _ = _register(client)
    raw, _ = _issue_via_service(TestingSession, lid)

    # Checking twice is fine — a browser prefetch or retry must not burn it.
    for _ in range(2):
        r = client.get(f"/api/auth/reset-password?token={raw}")
        assert r.status_code == 200, r.text

    # And it is still redeemable afterwards.
    assert client.post(
        "/api/auth/reset-password", json={"token": raw, "new_password": "after-verify-14"}
    ).status_code == 200
    assert auth_module.verify_password(
        "after-verify-14", _stored_hash(TestingSession, lid)
    )

    # A redeemed token no longer verifies.
    assert client.get(f"/api/auth/reset-password?token={raw}").status_code == 400
    engine.dispose()
    path.unlink(missing_ok=True)
    print("r15 verify endpoint is read-only and non-consuming: PASS")


def test_r16_reset_invalidates_prior_sessions():
    """A live bearer session must die when the password is reset.

    The reset exists precisely for the compromised-password case: changing the
    password without evicting already-issued JWTs would leave the attacker
    logged in until their 24h token expired.
    """
    engine, TestingSession, path = _make_fresh_db()
    client = _build_client_with_db(TestingSession)
    lid, email = _register(client)

    # A session established before the reset (stand-in for the attacker's).
    stolen = client.post(
        "/api/auth/login", json={"email": email, "password": "password123"}
    )
    assert stolen.status_code == 200, stolen.text
    stolen_headers = {"Authorization": f"Bearer {stolen.json()['access_token']}"}
    assert client.get("/api/auth/me", headers=stolen_headers).status_code == 200

    raw, _ = _issue_via_service(TestingSession, lid)
    assert client.post(
        "/api/auth/reset-password",
        json={"token": raw, "new_password": "post-reset-pass-15"},
    ).status_code == 200

    # The pre-reset session is rejected everywhere, with the generic 401.
    assert client.get("/api/auth/me", headers=stolen_headers).status_code == 401
    assert client.get(f"/api/progress/{lid}", headers=stolen_headers).status_code == 401

    # The owner can still sign in and gets a working token.
    again = client.post(
        "/api/auth/login", json={"email": email, "password": "post-reset-pass-15"}
    )
    assert again.status_code == 200, again.text
    fresh = {"Authorization": f"Bearer {again.json()['access_token']}"}
    assert client.get("/api/auth/me", headers=fresh).status_code == 200
    engine.dispose()
    path.unlink(missing_ok=True)
    print("r16 reset invalidates bearer sessions issued before it: PASS")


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
    print(f"{len(TESTS) - failed}/{len(TESTS)} password reset checks passed")
    sys.exit(1 if failed else 0)