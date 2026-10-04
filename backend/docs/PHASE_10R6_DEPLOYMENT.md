# Phase 10R.6 — Deployment Readiness (Audit + Configuration)

Date: 2026-10-04. Baseline: `main` at 10R.5 merge (`5d1ae1a`, PR #14).

Phase 10R.6 changed **no application code**. The only tracked changes are this
document, `render.yaml` (declares `AUTH_SECRET_KEY` as `sync: false`), and
documentation reconciliations (Groq-fallback corrections, stale "still to add"
claims, one duplicated diagram line). The 10R.1–10R.5 correctness/security
baseline is frozen and untouched.

Live deployment is **BLOCKED on secrets/infrastructure** (see §17): no Neon
`DATABASE_URL`, no `AUTH_SECRET_KEY`, no `GEMINI_API_KEY`, and no
Render/Vercel credentials are available in this environment. Nothing below
claims a live deploy, a live PostgreSQL verification, a live Gemini call, or a
browser E2E run — those all require provisioning first.

## 1. Deployment architecture

```
GitHub → Vercel (frontend) ──HTTPS──► Render (FastAPI) ──┬──► Neon Postgres
                                                          └──► Gemini (only)
LOCAL: FastAPI → SQLite (backend/pathfinder.db) | DEPLOYED: FastAPI → Neon (DATABASE_URL)
```

- Frontend: React 18 + Vite 5 + TypeScript → Vercel static `frontend/dist/`
  (SPA rewrite via `frontend/vercel.json`).
- Backend: FastAPI → Render (`rootDir: backend`,
  `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, `healthCheckPath: /health`).
- Database: Neon PostgreSQL in prod via `DATABASE_URL`; SQLite stays local-only.
- AI: Gemini only (`GEMINI_API_KEY`). There is **no Groq provider in code**
  (the single "Groq" mention repo-wide is a swap-note comment in
  `app/services/ai/llm_service.py:30`). Do not configure `GROQ_API_KEY`.
- Auth: JWT HS256 (`{sub, iat, exp}` only) + bcrypt, via `AUTH_SECRET_KEY`.

## 2. Frontend deployment (Vercel)

- `frontend/vercel.json`: `buildCommand: npm run build`, `outputDirectory: dist`,
  rewrite `/(.*) → /index.html`, so `/login`, `/dashboard`, `/profile`,
  `/path`, `/assessment` all resolve client-side. Verified by inspection;
  preserved unchanged.
- `npm run build` runs `tsc -b && vite build` and emits `frontend/dist/`
  (verified: typecheck PASS, build PASS, 83 modules).
- Set `VITE_API_BASE_URL=https://<RENDER_URL>` in the Vercel dashboard.
  Anything `VITE_*` is client-visible — never put `AUTH_SECRET_KEY`,
  `DATABASE_URL`, or `GEMINI_API_KEY` there.

## 3. Backend deployment (Render)

`render.yaml` (verified, no secret values — all secrets `sync: false`):

- `runtime: python`, `rootDir: backend`, `PYTHON_VERSION 3.13.0`
- build: `pip install -r requirements.txt`
  (`fastapi`, `uvicorn`, `SQLAlchemy`, `psycopg2-binary`, `PyJWT`, `bcrypt`,
  `google-genai`, `python-dotenv` — all pinned in `backend/requirements.txt`)
- start: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- `healthCheckPath: /health`
- env: `GEMINI_API_KEY`, `DATABASE_URL`, `CORS_ORIGINS`, `AUTH_SECRET_KEY`
  (all `sync: false`; real values via the Render dashboard only, never in git).

Dashboard steps: New → Blueprint → select repo → set the four secrets → Apply.

## 4. Database configuration

- `app/db/database.py::_resolve_database_url()`: blank `DATABASE_URL` →
  local SQLite (`backend/pathfinder.db`); otherwise the given URL, with
  `postgres://` normalized to `postgresql://` (Neon/Heroku-style URLs).
  `check_same_thread: False` is SQLite-only; `pool_pre_ping=True` always.
- SQLite FK enforcement: `PRAGMA foreign_keys=ON` on every SQLite connection
  (10R.2); a no-op guard keeps it off PostgreSQL (native enforcement).
- Schema: 10 tables via `Base.metadata.create_all()` at startup, plus
  `ensure_auth_columns()` (idempotent `ALTER TABLE` guarded by inspection +
  `CREATE UNIQUE INDEX IF NOT EXISTS ix_learners_email` — safe on both
  SQLite ≥3.8 and PostgreSQL ≥9.5). V1 `create_all()` strategy is deliberate
  (no prod DB exists to migrate); Alembic is deferred to the first
  post-deploy schema change, not introduced speculatively.
- PostgreSQL compatibility is **NOT VERIFIED** (no live PG available here):
  static checks only (URL normalization, portable column types, integer PKs,
  nullable fields, unique email index, transaction/rollback tests on SQLite).
  SQLite results do NOT prove PostgreSQL behavior.

## 5. Authentication configuration

See `backend/docs/PHASE_10R4_SECURITY.md` (canonical). 10R.6 summary:

- `POST /api/auth/register` → `{access_token, token_type, learner_id}` (409 on
  duplicate email, 400 on bad email/short password); `POST /api/auth/login` →
  generic 401 (no enumeration); `GET /api/auth/me` → learner fields, never
  `password_hash`.
- Every learner-state route uses `get_current_learner` (401, no fallback
  learner); client `learner_id` is never trusted (`require_self_or_404` → 403
  on mismatch); foreign attempt ids read 404 (no existence leak).

## 6. AUTH_SECRET_KEY behavior

`app/api/auth.py::resolve_auth_secret()` (10R.4A, fail-closed):

1. Non-blank `AUTH_SECRET_KEY` wins in **any** environment (tests set their own).
2. `APP_ENV=development` (also `dev`/`local`) with no secret → random
   **ephemeral** secret + warning (tokens die on restart; local-only).
3. Anything else (including `APP_ENV` unset) → `AuthSecretError` **at import**,
   so a misconfigured deploy fails at startup, not at first login.

Production rules: set a strong random secret
(`python -c "import secrets; print(secrets.token_hex(32))"`) in the Render
dashboard; **never** set `APP_ENV=development` in a shared deploy; never
commit the value; never log it (no secret logging exists in code).

## 7. CORS configuration

`app/main.py`: static localhost defaults (`:5173`/`:4173` http, both hosts)
plus comma-separated `CORS_ORIGINS` extras. No wildcard origin;
`allow_credentials=True` is intentional (bearer-token browser calls).
Production: `CORS_ORIGINS=https://<VERCEL_URL>`. Verified by inspection;
localhost defaults preserved for dev.

## 8. VITE_API_BASE_URL

`frontend/src/services/api.ts` (centralized client — the only place a backend
URL appears): `VITE_API_BASE_URL` with `http://127.0.0.1:8000` fallback for
local dev. Production sets `VITE_API_BASE_URL=https://<RENDER_URL>` in Vercel;
no component hardcodes a backend URL. Verified: no backend secret in any
`VITE_*` variable; login form sends `password` only to the backend.

## 9. Gemini configuration

`LLMService` (`app/services/ai/llm_service.py`): `GEMINI_API_KEY` from
environment only (backend `.env` supported locally via `load_dotenv`, never
overrides real env); raises a clear error when unset; lazy `google-genai`
import so tests import without the key. Ownership (`get_current_learner` +
`require_self_or_404`) runs **before** any LLM invocation on the AI routes;
invalid career/skill is rejected deterministically; AI explains/tutors around
deterministic backend state and never decides gaps/mastery/order. Without a key
the AI routes fail safely (no mock substituted here; AI tests mock at the LLM
boundary — `test_10r5_g1/g2`). No live Gemini call was made in 10R.6
(no key available).

## 10. Render configuration

Covered in §3. Health check `/health` is unauthenticated, returns only
`{"status": "healthy"}`, and exposes no secrets/paths/traces (§13 scope
verified by inspection; left unchanged).

## 11. Vercel configuration

Covered in §2. No extra Vercel configuration is needed beyond `vercel.json` +
the `VITE_API_BASE_URL` dashboard variable.

## 12. PostgreSQL requirements

Neon Free is the documented target (0.5 GB/project, scale-to-zero, no card).
What the backend needs from it: a `DATABASE_URL` connection string
(`?sslmode=require` as Neon provides), FK enforcement (native), a unique
email index, and transactional DDL/DML for `create_all()` +
`ensure_auth_columns()`. **Live verification pending** — connection, schema
creation, uniqueness, FKs, rollback, restart persistence, and the assessment/
mastery/progress flows must all be re-verified against real PostgreSQL after
provisioning (§17 checklist).

## 13. Health check

`GET /` → `{"message", "version"}`; `GET /health` → `{"status": "healthy"}`.
Both public by design, both leak-free. Unchanged in 10R.6.

## 14. Security requirements

- Secrets only in host env / local ignored `.env`; tracked tree contains only
  blank `.env.example` placeholders (secret scan PASS: no tracked `.env`,
  no tracked `.db`, no key-like patterns).
- Error surface: 401 (auth failure), 403 (cross-learner identity use),
  404 (owned-resource access / unknown career / invalid learner), 409
  (duplicate email), 400 (invalid domain input), 422 (FastAPI validation).
  No custom handlers leak stack traces, secrets, DB URLs, or FS paths
  (default FastAPI behavior; error-matrix test `test_10r5_h1` locks this).
- Deferred (documented, not built): OAuth, MFA, refresh rotation, email
  verification, RBAC/teams, password reset, larger question banks, dynamic
  resources, Alembic (on first post-deploy schema change).

## 15. Local production-like verification (10R.6, first-hand)

Fresh temp `sqlite://` DB + explicit test secret (real `pathfinder.db`
untouched), via `TestClient`:

- `GET /health` → 200 `{"status": "healthy"}`
- `POST /api/auth/register` → 200 + bearer token
- `GET /api/auth/me` (own token) → 200
- missing / wrong / malformed-scheme token → 401 ×3
- `POST /api/assessment/start` (own `learner_id`) → 200
- `POST /api/assessment/start` (`learner_id` + 999) → 403

Full suite: **83/83 PASS** (`10R.1`:11, `10R.2`:7, `10R.3`:9, `10R.4`:15,
`10R.5`:27, phase6:10, phase7:4). Frontend `npm run typecheck` PASS,
`npm run build` PASS (83 modules → `frontend/dist/`).
`git diff --check` clean; `backend/run.bat` / `frontend/run.bat` untracked
and untouched.

## 16. Live verification checklist (runs after provisioning)

Backend first (`/health`), then: PostgreSQL (connect → schema → uniqueness →
FKs → rollback → restart persistence → assessment/mastery/progress flows);
auth with two learners (register/login/me each; A→B profile/progress/
assessment/adaptation/AI → 403/404 per contract; no B-state mutation; wrong/
unknown/expired/malformed/wrong-secret/missing-token/invalid-sub/deleted-
learner cases); full product loop (register → profile → career → gaps →
prereqs → path → roadmap → resources → progress → mastery → assessment →
adaptation → AI explain/tutor) with deterministic backend authoritative;
prerequisite gating on a fresh learner (not-all-ready, blocked skills,
unlock on mastery, topo order); assessment integrity (server bar, forged
score/mastery ignored, bad question 400, idempotent replay, single history
row); AI (extraction/explain/tutor, ownership-first, no secret leakage);
frontend browser E2E on the deployed Vercel URL (console + network + CORS
inspection — a green Vercel build alone is NOT verification).

## 17. Known limitations

- **BLOCKED**: no `DATABASE_URL` / `AUTH_SECRET_KEY` / `GEMINI_API_KEY` /
  Render / Vercel access in this environment — deploy + all of §16 pending.
- PostgreSQL compatibility unverified (SQLite only).
- Gemini unverified live (no key; AI tests mock at the LLM boundary).
- Curated KB scale: 77 skills, 5 careers, 70 career-skill rows,
  65 prerequisites, 8 resources, 20 assessment questions across 6 skills.
- Prototype-grade identity (no OAuth/verification/reset); no Alembic yet;
  Render Free sleeps after 15 min idle (~1 min cold start — disclose in demo).

## 18. Deferred features

OAuth/MFA/refresh rotation/email verification/RBAC/teams/password reset;
Groq fallback (not implemented — do not document as available); dynamic
resource discovery; larger question banks; ML-based recommendations;
Alembic migrations (at first post-deploy schema change); k8s/microservices.

## 19. Rollback considerations

No production deployment exists, so there is nothing to roll back. First
deploy is backend-first (§16 order); if it fails, Render keeps the previous
state — fix config, redeploy, re-run §15 smoke locally first. Never roll back
by weakening auth, substituting SQLite for Postgres, or committing secrets.

## 20. Deployment troubleshooting

- Backend crashes at startup → `AUTH_SECRET_KEY` missing and `APP_ENV` not
  `development` (`AuthSecretError` is intentional — set the secret, do not
  set `APP_ENV=development` in prod).
- `401` on every call → token signed by a different secret (ephemeral dev
  secret after restart, or secret rotated without re-login).
- CORS errors in browser → `CORS_ORIGINS` missing the exact Vercel URL
  (scheme + host, no trailing slash issues — values are stripped).
- Empty AI responses → `GEMINI_API_KEY` unset/invalid (clear startup error
  from `LLMService`); AI routes need the key, deterministic routes do not.
- Data loss on Render redeploy → SQLite file on ephemeral FS — set Neon
  `DATABASE_URL`; never rely on the local `pathfinder.db` in prod.
- Frontend talks to localhost in prod → `VITE_API_BASE_URL` not set in the
  Vercel dashboard (rebuild after setting — it is baked in at build time).
