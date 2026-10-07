"""Phase 10R.5 — real test hardening (regression, isolation, integration).

TEST-ONLY hardening: no production behavior is changed by this module. Every
test runs on an isolated temporary SQLite database (never
backend/pathfinder.db), uses unique learner emails (no fixed IDs), restores
dependency overrides, and cleans up its temp file. Run under pytest OR plain
python:
    python tests/test_phase10r5_hardening.py

Sections (Phase 10R.5 Steps 3-10 + isolation self-check):
  A  auth regression        (a1-a9)
  B  ownership / IDOR        (b1-b4) — unauthorized request must not mutate
  C  prerequisite graph      (c1-c5)
  D  database integrity      (d1-d3)
  E  assessment end-to-end   (e1)
  F  progress + adaptation   (f1)
  G  AI boundary             (g1-g2)
  H  error paths             (h1)
  I  isolation self-check    (i1)
"""
import json
import os
import sys
import tempfile
import uuid
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import create_engine, event  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402

from app.db.database import Base  # noqa: E402
import app.models  # noqa: E402,F401  (register all models on Base)
from app.api import auth as auth_module  # noqa: E402

BACKEND_DIR = Path(__file__).resolve().parent.parent
BANK = {q["id"]: q for q in json.loads((BACKEND_DIR / "data" / "assessments.json").read_text(encoding="utf-8"))}

_counter = {"n": 0}


def _fresh_db():
    """Isolated temp SQLite DB with FK enforcement ON, all tables."""
    fd, path = tempfile.mkstemp(prefix=f"p10r5-{uuid.uuid4().hex}-", suffix=".db")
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


def _client(TestingSession):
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


def _restore():
    global _original_get_db
    from app.main import app
    from app.db.database import get_db

    if _original_get_db is _NO_ORIGINAL or _original_get_db is None:
        app.dependency_overrides.pop(get_db, None)
    else:
        app.dependency_overrides[get_db] = _original_get_db
    _original_get_db = _NO_ORIGINAL


@contextmanager
def _isolated():
    """Yield (client, TestingSession); always restore overrides + delete temp DB."""
    engine, TestingSession, path = _fresh_db()
    client = _client(TestingSession)
    try:
        yield client, TestingSession
    finally:
        _restore()
        engine.dispose()
        path.unlink(missing_ok=True)


def _register(client, name="Learner", **kw):
    """Register a unique credentialed learner. Returns (id, headers, email, password)."""
    _counter["n"] += 1
    email = f"p10r5-{_counter['n']}-{uuid.uuid4().hex[:8]}@test.local"
    body = {"email": email, "password": "password123", "name": name,
            "target_career": "genai_engineer"}
    body.update(kw)
    r = client.post("/api/auth/register", json=body)
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["token_type"] == "bearer" and data["access_token"]
    return data["learner_id"], {"Authorization": f"Bearer {data['access_token']}"}, email, "password123"


def _answers(start_body, correct=True):
    out = []
    for q in start_body["questions"]:
        ci = BANK[q["question_id"]]["correct_index"]
        n_opts = len(BANK[q["question_id"]]["options"])
        out.append({"question_id": q["question_id"],
                    "selected_index": ci if correct else (ci + 1) % n_opts})
    return out


# ---------------------------------------------------------------------------
# A — authentication regression (Step 3; complements, not duplicates, 10R.4)
# ---------------------------------------------------------------------------

def test_10r5_a1_duplicate_email_409():
    with _isolated() as (client, _):
        _, _, email, _ = _register(client)
        r = client.post("/api/auth/register", json={"email": email, "password": "password123"})
        assert r.status_code == 409, (r.status_code, r.text)
        assert "already" in r.json()["detail"].lower(), r.text
    print("a1 duplicate email -> 409: PASS")


def test_10r5_a2_email_normalization():
    with _isolated() as (client, _):
        lid, headers, email, _ = _register(client)
        mixed = "  " + email.upper() + "  "
        # login with different case/whitespace resolves to the same learner
        r = client.post("/api/auth/login", json={"email": mixed, "password": "password123"})
        assert r.status_code == 200, r.text
        assert r.json()["learner_id"] == lid
        # and the normalized form is taken on re-register -> 409 (not a second row)
        r2 = client.post("/api/auth/register", json={"email": mixed, "password": "password123"})
        assert r2.status_code == 409, (r2.status_code, r2.text)
        assert client.get("/api/auth/me", headers=headers).json()["learner_id"] == lid
    print("a2 email normalization (case/whitespace): PASS")


def test_10r5_a3_wrong_password_generic_401():
    with _isolated() as (client, _):
        _, _, email, _ = _register(client)
        bad = client.post("/api/auth/login", json={"email": email, "password": "wrongpass1"})
        assert bad.status_code == 401, (bad.status_code, bad.text)
        missing = client.post("/api/auth/login",
                              json={"email": "nobody-here@test.local", "password": "password123"})
        assert missing.status_code == 401, (missing.status_code, missing.text)
        # identical generic message — no user enumeration
        assert bad.json()["detail"] == missing.json()["detail"] == "Invalid authentication credentials"
    print("a3 wrong password / unknown email -> identical generic 401: PASS")


def test_10r5_a4_malformed_auth_scheme_401():
    with _isolated() as (client, TestingSession):
        lid, headers, _, _ = _register(client)
        good = headers["Authorization"].split(" ", 1)[1]
        variants = [
            None,                       # no header at all
            "Bearer",                   # scheme only
            "Bearer ",                  # empty token
            "Bearer not-a-token",       # garbage
            f"Token {good}",            # wrong scheme, valid token
        ]
        for v in variants:
            h = {} if v is None else {"Authorization": v}
            r = client.get(f"/api/progress/{lid}", headers=h)
            assert r.status_code == 401, (v, r.status_code, r.text)
            assert "invalid" in r.json()["detail"].lower() or "authentication" in r.json()["detail"].lower()
        # Starlette parses the scheme case-insensitively / whitespace-tolerantly,
        # but the credential itself is still verified: same valid token, same
        # identity — never a bypass, and a forged token in any casing fails.
        for v in (f"Bearer  {good}", "bearer " + good):
            r = client.get(f"/api/progress/{lid}", headers={"Authorization": v})
            assert r.status_code == 200, (v, r.status_code, r.text)
        forged = {"Authorization": "bearer forged-token"}
        assert client.get(f"/api/progress/{lid}", headers=forged).status_code == 401
        # control: the real token still works
        assert client.get(f"/api/progress/{lid}", headers=headers).status_code == 200
    print("a4 malformed authorization header variants -> 401: PASS")


def test_10r5_a5_expired_token_401():
    import jwt
    with _isolated() as (client, _):
        lid, headers, _, _ = _register(client)
        expired = "Bearer " + jwt.encode(
            {"sub": str(lid),
             "exp": int((datetime.now(timezone.utc) - timedelta(hours=1)).timestamp())},
            auth_module.resolve_auth_secret(), algorithm="HS256")
        r = client.get(f"/api/progress/{lid}", headers={"Authorization": expired})
        assert r.status_code == 401, (r.status_code, r.text)
        assert client.get(f"/api/progress/{lid}", headers=headers).status_code == 200
    print("a5 expired token -> 401, live token unaffected: PASS")


def test_10r5_a6_wrong_secret_token_401():
    import jwt
    with _isolated() as (client, _):
        lid, headers, _, _ = _register(client)
        forged = "Bearer " + jwt.encode(
            {"sub": str(lid),
             "exp": int((datetime.now(timezone.utc) + timedelta(hours=1)).timestamp())},
            "definitely-the-wrong-secret-0000", algorithm="HS256")
        r = client.get(f"/api/progress/{lid}", headers={"Authorization": forged})
        assert r.status_code == 401, (r.status_code, r.text)
        assert client.get(f"/api/progress/{lid}", headers=headers).status_code == 200
    print("a6 token signed with wrong secret -> 401: PASS")


def test_10r5_a7_invalid_sub_401():
    import jwt
    secret = auth_module.resolve_auth_secret()
    with _isolated() as (client, _):
        lid, headers, _, _ = _register(client)
        exp = int((datetime.now(timezone.utc) + timedelta(hours=1)).timestamp())
        for sub in ("not-an-int", "", "12.5", "999999999"):
            tok = "Bearer " + jwt.encode({"sub": sub, "exp": exp}, secret, algorithm="HS256")
            r = client.get(f"/api/progress/{lid}", headers={"Authorization": tok})
            assert r.status_code == 401, (sub, r.status_code, r.text)
        no_sub = "Bearer " + jwt.encode({"exp": exp}, secret, algorithm="HS256")
        assert client.get(f"/api/progress/{lid}",
                          headers={"Authorization": no_sub}).status_code == 401
        assert client.get(f"/api/progress/{lid}", headers=headers).status_code == 200
    print("a7 invalid/missing sub claim -> 401: PASS")


def test_10r5_a8_password_never_exposed_sweep():
    with _isolated() as (client, _):
        lid, headers, email, _ = _register(client, name="Ada Lovelace")
        bodies = [
            client.post("/api/auth/login",
                        json={"email": email, "password": "password123"}).json(),
            client.get("/api/auth/me", headers=headers).json(),
            client.get(f"/api/profile/{lid}", headers=headers).json(),
        ]
        for body in bodies:
            blob = json.dumps(body).lower()
            assert "password" not in blob, body
            assert "$2b$" not in blob and "$2a$" not in blob, body
    print("a8 password/hash absent from register/login/me/profile: PASS")


def test_10r5_a9_auth_errors_generic_no_leak():
    with _isolated() as (client, _):
        lid, _, _, _ = _register(client)
        probes = [
            {"Authorization": "Bearer garbage.token.here"},
            {"Authorization": "Bearer "},
        ]
        for h in probes:
            r = client.get(f"/api/progress/{lid}", headers=h)
            assert r.status_code == 401, (h, r.status_code, r.text)
            blob = r.text.lower()
            for leaked in ("expired", "signature", "jwt", "traceback", "secret", "hs256", "decode"):
                assert leaked not in blob, (h, r.text)
    print("a9 401 bodies are generic (no JWT internals): PASS")


# ---------------------------------------------------------------------------
# B — ownership / IDOR: unauthorized request must not mutate victim state
# ---------------------------------------------------------------------------

def test_10r5_b1_profile_idor_no_mutation():
    with _isolated() as (client, TestingSession):
        lid_a, ha = _register(client, "Learner A")[:2]
        lid_b, hb = _register(client, "Learner B")[:2]
        before = client.get(f"/api/profile/{lid_b}", headers=hb).json()
        assert client.get(f"/api/profile/{lid_b}", headers=ha).status_code == 403
        after = client.get(f"/api/profile/{lid_b}", headers=hb).json()
        assert before == after, (before, after)
        assert lid_a != lid_b
    print("b1 cross-learner profile read -> 403, victim unchanged: PASS")


def test_10r5_b2_progress_idor_no_mutation():
    with _isolated() as (client, TestingSession):
        lid_a, ha = _register(client, "Learner A")[:2]
        lid_b, hb = _register(client, "Learner B")[:2]
        assert client.post("/api/progress/complete", headers=hb,
                           json={"resource_id": "res-victim"}).status_code == 200
        db = TestingSession()
        try:
            n_before = db.query(app.models.Progress).filter(
                app.models.Progress.learner_id == lid_b).count()
            a_before = db.query(app.models.Activity).filter(
                app.models.Activity.learner_id == lid_b).count()
        finally:
            db.close()
        assert client.get(f"/api/progress/{lid_b}", headers=ha).status_code == 403
        assert client.post("/api/progress/activity", headers=ha, json={
            "learner_id": lid_b, "resource_id": "res-evil",
            "activity_type": "view"}).status_code == 403
        assert client.post("/api/progress/complete", headers=ha, json={
            "learner_id": lid_b, "resource_id": "res-evil"}).status_code == 403
        db = TestingSession()
        try:
            assert db.query(app.models.Progress).filter(
                app.models.Progress.learner_id == lid_b).count() == n_before == 1
            assert db.query(app.models.Activity).filter(
                app.models.Activity.learner_id == lid_b).count() == a_before == 1
            assert db.query(app.models.Progress).filter(
                app.models.Progress.resource_id == "res-evil").count() == 0
            assert db.query(app.models.Progress).filter(
                app.models.Progress.learner_id == lid_a).count() == 0
        finally:
            db.close()
    print("b2 cross-learner progress read/mutate -> 403, victim rows unchanged: PASS")


def test_10r5_b3_assessment_idor_no_mutation():
    with _isolated() as (client, TestingSession):
        _, ha = _register(client, "Learner A")[:2]
        lid_b, hb = _register(client, "Learner B")[:2]
        s = client.post("/api/assessment/start", headers=hb, json={
            "skill_id": "embeddings", "num_questions": 2,
            "target_career": "genai_engineer"})
        assert s.status_code == 200, s.text
        aid = s.json()["assessment_id"]
        assert client.get(f"/api/assessment/{aid}", headers=ha).status_code == 404
        assert client.get(f"/api/assessment/{aid}/result", headers=ha).status_code == 404
        evil = client.post("/api/assessment/submit", headers=ha, json={
            "assessment_id": aid,
            "answers": [{"question_id": q["question_id"], "selected_index": 0}
                        for q in s.json()["questions"]]})
        assert evil.status_code == 404, (evil.status_code, evil.text)
        db = TestingSession()
        try:
            attempt = db.query(app.models.AssessmentAttempt).filter(
                app.models.AssessmentAttempt.id == aid).one()
            assert attempt.status == "started" and attempt.score is None
            assert db.query(app.models.MasteryHistory).filter(
                app.models.MasteryHistory.learner_id == lid_b).count() == 0
        finally:
            db.close()
        # owner flow still intact
        assert client.get(f"/api/assessment/{aid}", headers=hb).status_code == 200
    print("b3 cross-learner assessment read/submit -> 404, attempt untouched: PASS")


def test_10r5_b4_adaptation_ai_idor_no_mutation():
    with _isolated() as (client, TestingSession):
        _, ha = _register(client, "Learner A")[:2]
        lid_b, hb = _register(client, "Learner B")[:2]
        db = TestingSession()
        try:
            prog_before = db.query(app.models.Progress).count()
            mh_before = db.query(app.models.MasteryHistory).count()
        finally:
            db.close()
        assert client.post("/api/adaptation/recalculate", headers=ha, json={
            "learner_id": lid_b, "target_career": "genai_engineer"}).status_code == 403
        assert client.post("/api/ai/explain", headers=ha, json={
            "learner_id": lid_b, "target_career": "genai_engineer",
            "skill_id": "python"}).status_code == 403
        assert client.post("/api/ai/tutor", headers=ha, json={
            "learner_id": lid_b, "target_career": "genai_engineer",
            "question": "What is B doing?"}).status_code == 403
        db = TestingSession()
        try:
            assert db.query(app.models.Progress).count() == prog_before
            assert db.query(app.models.MasteryHistory).count() == mh_before
            assert db.query(app.models.Progress).filter(
                app.models.Progress.learner_id == lid_b).count() == 0
        finally:
            db.close()
        assert client.post("/api/adaptation/recalculate", headers=hb, json={
            "target_career": "genai_engineer"}).status_code == 200
    print("b4 cross-learner adaptation/AI -> 403, no state change: PASS")


# ---------------------------------------------------------------------------
# C — prerequisite regression on the real GenAI graph (Step 5)
# ---------------------------------------------------------------------------

def _genai_edges():
    from app.data_loader import load_prerequisites
    return load_prerequisites()


def test_10r5_c1_fresh_genai_not_all_ready():
    from app.data_loader import load_career_requirements
    from app.services.path.path_generator import generate_learning_path
    from app.services.prerequisites import build_prerequisite_map
    from app.services.recommendation.recommendation_service import recommend_skills
    from app.services.path.path_generator import calculate_skill_gaps
    reqs = load_career_requirements("genai_engineer")
    edges = _genai_edges()
    assert len(edges) > 0 and len(reqs) > 0
    gaps = calculate_skill_gaps({}, reqs)
    recs = recommend_skills(gaps, edges, {})
    path = generate_learning_path(recs, edges, current_skills={},
                                  career_requirements=reqs)
    assert path["blocked_skills"] > 0, path
    assert path["ready_skills"] < path["total_skills"], path
    assert any(r["readiness"] == "blocked" for r in recs), recs
    assert build_prerequisite_map(edges)  # non-trivial graph
    print(f"c1 fresh GenAI learner blocked={path['blocked_skills']}/"
          f"total={path['total_skills']}: PASS")


def test_10r5_c2_threshold_unlock_boundary():
    from app.services.path.path_generator import generate_learning_path
    from app.services.recommendation.recommendation_service import recommend_skills
    edges = [{"skill_id": "ml_fundamentals",
              "prerequisite_skill_id": "statistics", "type": "soft"}]
    reqs = [{"skill_id": "statistics", "required_mastery": 70.0, "importance": "high"},
            {"skill_id": "ml_fundamentals", "required_mastery": 70.0, "importance": "high"}]
    gap_below = [{"skill_id": "ml_fundamentals", "current_mastery": 10.0,
                  "required_mastery": 70.0, "gap": 60.0,
                  "importance": "high", "priority_score": 9.0}]
    blocked = recommend_skills(gap_below, edges, {"statistics": 69.9, "ml_fundamentals": 10.0},
                               career_requirements=reqs)
    assert blocked[0]["readiness"] == "blocked", blocked[0]
    ready = recommend_skills(gap_below, edges, {"statistics": 70.0, "ml_fundamentals": 10.0},
                             career_requirements=reqs)
    assert ready[0]["readiness"] == "ready" and ready[0]["blocked_by"] == [], ready[0]
    path = generate_learning_path(ready, edges,
                                  current_skills={"statistics": 70.0, "ml_fundamentals": 10.0},
                                  career_requirements=reqs)
    step = next(s for s in path["learning_path"] if s["skill_id"] == "ml_fundamentals")
    assert step["status"] == "ready", step
    print("c2 69.9 blocks / 70.0 unlocks at the career bar: PASS")


def test_10r5_c3_real_graph_topo_layers_valid():
    from app.data_loader import load_career_requirements
    from app.services.path.path_generator import calculate_skill_gaps, generate_learning_path
    from app.services.prerequisites import build_prerequisite_map, find_prerequisite_cycle
    from app.services.recommendation.recommendation_service import recommend_skills
    from app.services.roadmap import generate_roadmap
    reqs = load_career_requirements("genai_engineer")
    edges = _genai_edges()
    pmap = build_prerequisite_map(edges)
    assert find_prerequisite_cycle(pmap) is None
    gaps = calculate_skill_gaps({}, reqs)
    recs = recommend_skills(gaps, edges, {})
    path = generate_learning_path(recs, edges, current_skills={}, career_requirements=reqs)
    order = [s["skill_id"] for s in path["learning_path"]]
    for target, sources in pmap.items():
        if target in order:
            for source in sources:
                if source in order:
                    assert order.index(source) < order.index(target), (source, target)
    roadmap = generate_roadmap(path["learning_path"], "GenAI Engineer", hours_per_week=10.0)
    assert len(roadmap["phases"]) > 1, roadmap
    seen = set()

    def _phase_skill_ids(phase):
        out = []
        for item in phase["skills"]:
            out.append(item["skill_id"] if isinstance(item, dict) else item)
        return out

    # Dependency layers: no prerequisite may appear in a LATER phase than its
    # dependent (same-phase colocation is allowed — phases are time chunks,
    # the path order inside carries the topological sequence, verified above).
    phase_of = {}
    for idx, phase in enumerate(roadmap["phases"]):
        for sid in _phase_skill_ids(phase):
            phase_of.setdefault(sid, idx)
    for target, sources in pmap.items():
        if target in phase_of:
            for source in sources:
                if source in phase_of:
                    assert phase_of[source] <= phase_of[target], (source, target)
    print(f"c3 real graph topo + {len(roadmap['phases'])} roadmap layers valid: PASS")


def test_10r5_c4_missing_prereq_ref_never_ready():
    from app.services.recommendation.recommendation_service import recommend_skills
    edges = [{"skill_id": "rag", "prerequisite_skill_id": "ghost_skill_xyz", "type": "required"}]
    recs = recommend_skills(
        [{"skill_id": "rag", "current_mastery": 0.0, "required_mastery": 70.0,
          "gap": 70.0, "importance": "high", "priority_score": 9.0}],
        edges, {"rag": 0.0})
    assert recs[0]["readiness"] == "blocked", recs[0]
    assert recs[0]["blocked_by"] == ["ghost_skill_xyz"], recs[0]
    print("c4 unknown prerequisite reference blocks (never silent-ready): PASS")


def test_10r5_c5_zero_gap_career_bar_ready():
    # Regression: required=60, current=65, gap=0 must be READY (not blocked
    # by the 70.0 fallback default) across recommendation AND path layers.
    from app.services.path.path_generator import generate_learning_path
    from app.services.recommendation.recommendation_service import recommend_skills
    reqs = [{"skill_id": "statistics", "required_mastery": 60.0, "importance": "high"},
            {"skill_id": "machine_learning", "required_mastery": 60.0, "importance": "high"}]
    current = {"statistics": 65.0, "machine_learning": 10.0}
    edges = [{"skill_id": "machine_learning",
              "prerequisite_skill_id": "statistics", "type": "soft"}]
    recs = recommend_skills(
        [{"skill_id": "machine_learning", "current_mastery": 10.0,
          "required_mastery": 60.0, "gap": 50.0,
          "importance": "high", "priority_score": 9.0}],
        edges, current, career_requirements=reqs)
    assert recs[0]["readiness"] == "ready" and recs[0]["blocked_by"] == [], recs[0]
    path = generate_learning_path(recs, edges, current_skills=current,
                                  career_requirements=reqs)
    step = next(s for s in path["learning_path"] if s["skill_id"] == "machine_learning")
    assert step["status"] == "ready", step
    print("c5 required=60/current=65/gap=0 is ready at every layer: PASS")


# ---------------------------------------------------------------------------
# D — database integrity (Step 6)
# ---------------------------------------------------------------------------

def test_10r5_d1_fk_rejects_orphans_all_tables():
    with _isolated() as (_, TestingSession):
        db = TestingSession()
        orphans = [
            app.models.MasteryHistory(learner_id=111111, skill_id="python",
                                      mastery=50.0, source="quiz"),
            app.models.Progress(learner_id=111111, resource_id="r1",
                                status="completed", progress_percent=100.0),
            app.models.Activity(learner_id=111111, resource_id="r1",
                                activity_type="view"),
            app.models.AssessmentAttempt(learner_id=111111, skill_id="python",
                                         question_ids="[]", required_mastery=70.0,
                                         status="started"),
        ]
        for row in orphans:
            db.add(row)
            try:
                db.commit()
            except Exception as e:
                assert "FOREIGN KEY" in str(e).upper(), e
            else:
                raise AssertionError(
                    f"SQLite accepted orphan {type(row).__name__} — FK enforcement is OFF")
            finally:
                db.rollback()
        for model in (app.models.MasteryHistory, app.models.Progress,
                      app.models.Activity, app.models.AssessmentAttempt):
            assert db.query(model).count() == 0, model.__tablename__
        db.close()
    print("d1 orphan rows rejected on all 4 learner-owned tables: PASS")


def test_10r5_d2_unique_email_and_rollback_clean():
    with _isolated() as (client, TestingSession):
        lid, _, email, _ = _register(client)
        dup = client.post("/api/auth/register",
                          json={"email": email, "password": "password123"})
        assert dup.status_code == 409, (dup.status_code, dup.text)
        db = TestingSession()
        try:
            assert db.query(app.models.Learner).filter(
                app.models.Learner.email == email.strip().lower()).count() == 1
            assert db.query(app.models.Learner).count() == 1
            assert db.query(app.models.Progress).count() == 0
            assert db.query(app.models.MasteryHistory).filter(
                app.models.MasteryHistory.learner_id != lid).count() == 0
        finally:
            db.close()
    print("d2 duplicate email rejected, no partial rows left behind: PASS")


def test_10r5_d3_success_vs_failed_transaction():
    with _isolated() as (client, TestingSession):
        lid, headers, _, _ = _register(client)
        ok = client.post("/api/progress/complete", headers=headers,
                         json={"resource_id": "res-commit-ok"})
        assert ok.status_code == 200, ok.text
        bad = client.post("/api/assessment/submit", headers=headers, json={
            "assessment_id": 999999999,
            "answers": [{"question_id": "x", "selected_index": 0}]})
        assert bad.status_code == 404, (bad.status_code, bad.text)
        db = TestingSession()
        try:
            assert db.query(app.models.Progress).filter(
                app.models.Progress.learner_id == lid,
                app.models.Progress.resource_id == "res-commit-ok").count() == 1
            assert db.query(app.models.Progress).filter(
                app.models.Progress.learner_id == lid).count() == 1
            assert db.query(app.models.AssessmentAttempt).count() == 0
            raw = db.connection().exec_driver_sql("PRAGMA foreign_keys").scalar()
            assert raw == 1, f"FK pragma = {raw}"
        finally:
            db.close()
    print("d3 committed write persists, failed write leaves no trace, FK ON: PASS")


# ---------------------------------------------------------------------------
# E — assessment end-to-end: the real product flow (Step 7)
# ---------------------------------------------------------------------------

def test_10r5_e1_assessment_full_flow():
    with _isolated() as (client, TestingSession):
        lid, _, email, _ = _register(client)
        login = client.post("/api/auth/login",
                            json={"email": email, "password": "password123"})
        assert login.status_code == 200, login.text
        h = {"Authorization": f"Bearer {login.json()['access_token']}"}
        assert login.json()["learner_id"] == lid

        start = client.post("/api/assessment/start", headers=h, json={
            "skill_id": "embeddings", "num_questions": 2,
            "target_career": "genai_engineer"})
        assert start.status_code == 200, start.text
        body = start.json()
        aid = body["assessment_id"]
        assert body["learner_id"] == lid
        # question snapshot carries no answers
        assert len(body["questions"]) == 2
        for q in body["questions"]:
            for forbidden in ("correct_index", "correct", "answer"):
                assert forbidden not in json.dumps(q).lower(), q

        res = client.post("/api/assessment/submit", headers=h, json={
            "assessment_id": aid, "answers": _answers(body, correct=True)})
        assert res.status_code == 200, res.text
        submitted = res.json()
        assert submitted["percentage"] == 100.0, submitted
        assert submitted["required_mastery"] == 65.0, submitted  # career_skills.json bar
        assert submitted["new_mastery"] == 70.0, submitted       # 0.3*0 + 0.7*100
        assert submitted["previous_mastery"] == 0.0, submitted

        # duplicate submit replays stored numbers (idempotent, one mastery row)
        again = client.post("/api/assessment/submit", headers=h, json={
            "assessment_id": aid, "answers": _answers(body, correct=False)})
        assert again.status_code == 200, again.text
        assert again.json()["percentage"] == 100.0
        assert again.json()["new_mastery"] == submitted["new_mastery"]

        got = client.get(f"/api/assessment/{aid}/result", headers=h)
        assert got.status_code == 200, got.text
        for field in ("percentage", "required_mastery", "previous_mastery",
                      "new_mastery", "gap_before", "gap_after", "status"):
            assert got.json()[field] == submitted[field], (field, got.json())

        db = TestingSession()
        try:
            attempt = db.query(app.models.AssessmentAttempt).filter(
                app.models.AssessmentAttempt.id == aid).one()
            assert attempt.status == "submitted"
            assert float(attempt.score) == 100.0
            assert float(attempt.new_mastery) == 70.0
            rows = db.query(app.models.MasteryHistory).filter(
                app.models.MasteryHistory.learner_id == lid,
                app.models.MasteryHistory.skill_id == "embeddings",
                app.models.MasteryHistory.source == "quiz").all()
            assert len(rows) == 1, len(rows)
            assert float(rows[0].mastery) == submitted["new_mastery"]
        finally:
            db.close()

        # adaptation sees the updated mastery: embeddings gap cleared
        ad = client.post("/api/adaptation/recalculate", headers=h, json={
            "target_career": "genai_engineer"})
        assert ad.status_code == 200, ad.text
        assert "embeddings" not in [g["skill_id"] for g in ad.json()["skill_gaps"]], \
            ad.json()["skill_gaps"]
    print("e1 register->login->start->submit->result->mastery->adapt->GET: PASS")


# ---------------------------------------------------------------------------
# F — progress + adaptation integration (Step 8)
# ---------------------------------------------------------------------------

def test_10r5_f1_resource_completion_updates_mastery_and_path():
    # Documents the intentional distinction:
    #   resource completion -> deterministic +10 toward the resource's skill
    #   (capped at 100), source="resource_completion"
    #   quiz submit         -> canonical blend 0.3*prev + 0.7*score,
    #   source="quiz"
    with _isolated() as (client, TestingSession):
        lid_a, ha, _, _ = _register(client, "Learner A")
        lid_b, hb, _, _ = _register(client, "Learner B")

        before = client.post("/api/adaptation/recalculate", headers=ha, json={
            "target_career": "genai_engineer"}).json()
        gap_before = next(g["gap"] for g in before["skill_gaps"]
                          if g["skill_id"] == "python")

        r = client.post("/api/progress/complete", headers=ha, json={
            "resource_id": "python_basics_01"})  # real catalog -> skill python
        assert r.status_code == 200, r.text

        # idempotent re-complete: 200 without a second mastery write
        r2 = client.post("/api/progress/complete", headers=ha, json={
            "resource_id": "python_basics_01"})
        assert r2.status_code == 200, r2.text

        db = TestingSession()
        try:
            rows = db.query(app.models.MasteryHistory).filter(
                app.models.MasteryHistory.learner_id == lid_a,
                app.models.MasteryHistory.skill_id == "python",
                app.models.MasteryHistory.source == "resource_completion").all()
            assert len(rows) == 1, len(rows)
            assert float(rows[0].mastery) == 10.0, float(rows[0].mastery)
            assert db.query(app.models.MasteryHistory).filter(
                app.models.MasteryHistory.learner_id == lid_b).count() == 0
            assert db.query(app.models.Progress).filter(
                app.models.Progress.learner_id == lid_b).count() == 0
        finally:
            db.close()

        after = client.post("/api/adaptation/recalculate", headers=ha, json={
            "target_career": "genai_engineer"}).json()
        gap_after = next(g["gap"] for g in after["skill_gaps"]
                         if g["skill_id"] == "python")
        assert gap_after == gap_before - 10.0, (gap_before, gap_after)

        # learner B's path is unaffected by A's completion
        path_b = client.post("/api/adaptation/recalculate", headers=hb, json={
            "target_career": "genai_engineer"}).json()
        gap_b = next(g["gap"] for g in path_b["skill_gaps"]
                     if g["skill_id"] == "python")
        assert gap_b == gap_before, (gap_b, gap_before)
    print("f1 resource +10 -> gap shrinks 10, learner B untouched: PASS")


# ---------------------------------------------------------------------------
# G — AI boundary: LLM never decides deterministic values (Step 9)
# ---------------------------------------------------------------------------

class _FakeLLM:
    def __init__(self, *a, **k):
        pass

    def generate_tutor_response(self, prompt):
        assert "PathFinder" in prompt
        return "Mocked personalized explanation."


def test_10r5_g1_ai_context_deterministic_llm_mocked_at_boundary():
    import app.api.routes.ai_tutor as ai_route
    with _isolated() as (client, TestingSession):
        lid, headers, _, _ = _register(client)
        db = TestingSession()
        try:
            db.add(app.models.MasteryHistory(learner_id=lid, skill_id="python",
                                             mastery=40.0, source="self_assessment"))
            db.commit()
        finally:
            db.close()
        with patch.object(ai_route, "LLMService", _FakeLLM):
            r = client.post("/api/ai/explain", headers=headers, json={
                "target_career": "genai_engineer", "skill_id": "python"})
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["answer"] == "Mocked personalized explanation."
        sel = body["context"]["selected_skill"]
        # deterministic backend numbers, not LLM inventions
        assert sel["current_mastery"] == 40.0, sel
        assert sel["required_mastery"] == 70.0, sel
        assert sel["gap"] == 30.0, sel
        assert body["learner_id"] == lid
        # roadmap ordering in the same context comes from prerequisite logic
        assert ("current_roadmap" in body["context"]
                or "current_learning_path" in body["context"]), \
            body["context"].keys()
    print("g1 AI context deterministic under mocked LLM: PASS")


def test_10r5_g2_ai_cross_learner_and_invalid_context():
    import app.api.routes.ai_tutor as ai_route
    with _isolated() as (client, _):
        _, ha = _register(client, "Learner A")[:2]
        lid_b, hb = _register(client, "Learner B")[:2]
        with patch.object(ai_route, "LLMService", _FakeLLM):
            # cross-learner rejected before any LLM call
            for url, payload in [
                ("/api/ai/explain", {"learner_id": lid_b,
                                     "target_career": "genai_engineer",
                                     "skill_id": "python"}),
                ("/api/ai/tutor", {"learner_id": lid_b,
                                   "target_career": "genai_engineer",
                                   "question": "hi"}),
            ]:
                r = client.post(url, headers=ha, json=payload)
                assert r.status_code == 403, (url, r.status_code, r.text)
            # invalid contexts are controlled 404s, never LLM output
            assert client.post("/api/ai/explain", headers=hb, json={
                "target_career": "jedi_master", "skill_id": "python"}).status_code == 404
            assert client.post("/api/ai/explain", headers=hb, json={
                "target_career": "data_scientist",
                "skill_id": "rag_fundamentals"}).status_code == 404
            # own data still served
            ok = client.post("/api/ai/tutor", headers=hb, json={
                "target_career": "genai_engineer", "question": "hi"})
            assert ok.status_code == 200, ok.text
            assert ok.json()["learner_id"] == lid_b
    print("g2 AI cross-learner 403 + invalid context 404: PASS")


# ---------------------------------------------------------------------------
# H — error paths: status + safe message + no mutation (Step 10)
# ---------------------------------------------------------------------------

def test_10r5_h1_error_matrix():
    with _isolated() as (client, TestingSession):
        lid, headers, _, _ = _register(client)
        db = TestingSession()
        try:
            base = (db.query(app.models.Progress).count(),
                    db.query(app.models.MasteryHistory).count(),
                    db.query(app.models.AssessmentAttempt).count())
        finally:
            db.close()
        cases = [
            ("unknown career on start", "POST", "/api/assessment/start",
             {"skill_id": "python", "num_questions": 2,
              "target_career": "jedi_master"}, 404),
            ("unknown skill on start", "POST", "/api/assessment/start",
             {"skill_id": "no_such_skill_xyz", "num_questions": 2}, 404),
            ("unknown assessment read", "GET", "/api/assessment/999999999",
             None, 404),
            ("unknown assessment result", "GET", "/api/assessment/999999999/result",
             None, 404),
            ("unknown assessment submit", "POST", "/api/assessment/submit",
             {"assessment_id": 999999999,
              "answers": [{"question_id": "x", "selected_index": 0}]}, 404),
            ("unknown career on adapt", "POST", "/api/adaptation/recalculate",
             {"target_career": "jedi_master"}, 404),
            ("duplicate email", "POST", "/api/auth/register",
             {"email": f"dup-{uuid.uuid4().hex}@test.local",
              "password": "password123"}, None),  # handled separately
            ("unauthenticated profile", None, None, None, 401),
            ("cross-learner progress", "GET", "/api/progress/4242424242",
             None, 403),
            ("malformed auth", "GET", f"/api/progress/{lid}", "BAD-HEADER", 401),
        ]
        for name, method, url, payload, expected in cases:
            if name == "duplicate email":
                first = client.post(url, json=payload)
                assert first.status_code == 200, (name, first.text)
                # cleanup: second register with same email on the SAME isolated
                # DB must 409 — proves the constraint without extra state
                second = client.post(url, json=payload)
                assert second.status_code == 409, (name, second.text)
                continue
            if name == "unauthenticated profile":
                r = client.get(f"/api/profile/{lid}")
                assert r.status_code == 401, (name, r.status_code, r.text)
                continue
            if payload == "BAD-HEADER":
                r = client.get(url, headers={"Authorization": "Bearer nope"})
            elif method == "GET":
                r = client.get(url, headers=headers)
            else:
                r = client.post(url, headers=headers, json=payload)
            assert r.status_code == expected, (name, r.status_code, r.text)
            assert "detail" in r.json(), (name, r.text)
            assert "traceback" not in r.text.lower(), (name, r.text)
        # invalid question id on a real attempt -> 400, attempt untouched
        s = client.post("/api/assessment/start", headers=headers, json={
            "skill_id": "python", "num_questions": 2,
            "target_career": "genai_engineer"})
        aid = s.json()["assessment_id"]
        bad_q = client.post("/api/assessment/submit", headers=headers, json={
            "assessment_id": aid,
            "answers": [{"question_id": "not-a-real-question",
                         "selected_index": 0}]})
        assert bad_q.status_code == 400, (bad_q.status_code, bad_q.text)
        # profile create with half-credential -> 400, no learner row added
        db = TestingSession()
        try:
            before_learners = db.query(app.models.Learner).count()
        finally:
            db.close()
        half = client.post("/api/profile/create", json={
            "name": "Half", "target_career": "genai_engineer",
            "email": f"half-{uuid.uuid4().hex}@test.local"})
        assert half.status_code in (400, 422), (half.status_code, half.text)
        db = TestingSession()
        try:
            assert db.query(app.models.Learner).count() == before_learners, \
                "half-credential create must not add a learner row"
            # only the one legitimate attempt + zero quiz mastery from failures
            assert db.query(app.models.AssessmentAttempt).count() == base[2] + 1
            assert db.query(app.models.Progress).count() == base[0]
        finally:
            db.close()
    print("h1 error matrix (status + safe message + no mutation): PASS")


# ---------------------------------------------------------------------------
# I — isolation self-check (Step 2)
# ---------------------------------------------------------------------------

def test_10r5_i1_uses_isolated_database():
    from app.db import database as app_db
    url = app_db.DATABASE_URL
    assert "pathfinder-test-" in url or "p10r" in url or "tmp" in url.lower(), url
    prod = (BACKEND_DIR / "pathfinder.db").as_posix()
    assert Path(url.replace("sqlite:///", "")).as_posix() != prod, url
    assert os.getenv("AUTH_SECRET_KEY"), "test signing secret must be configured"
    print(f"i1 isolated DB in use ({Path(url.replace('sqlite:///', '')).parent.name}): PASS")


import pytest  # noqa: E402


@pytest.fixture(autouse=True)
def _restore_overrides():
    yield
    _restore()


TESTS = [v for k, v in sorted(globals().items()) if k.startswith("test_")]


if __name__ == "__main__":
    failed = 0
    for t in TESTS:
        try:
            t()
        except AssertionError as e:
            failed += 1
            print(f"{t.__name__}: FAIL — {e}")
    print(f"{len(TESTS) - failed}/{len(TESTS)} Phase 10R.5 hardening checks passed")
    sys.exit(1 if failed else 0)
