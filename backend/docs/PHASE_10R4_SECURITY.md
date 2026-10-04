# Phase 10R.4 — Minimum Authentication & Ownership Security

V1 minimum application security for PathFinder. Not an enterprise identity
platform — deliberately small on top of the stabilized 10R.1 (prerequisites),
10R.2 (database integrity), and 10R.3 (assessment integrity) behavior, which
is unchanged.

## 1. Authentication architecture

```
POST /api/auth/register   {email, password, name?, target_career?, ...} -> {access_token, token_type, learner_id}
POST /api/auth/login      {email, password}                             -> {access_token, token_type, learner_id}
GET  /api/auth/me         (Bearer token)                                -> {learner_id, email, name, goal, ...}
```

- Passwords: **bcrypt** (`bcrypt` package, salted adaptive hash). Plaintext is
  never stored, never returned, never logged.
- Tokens: **HS256 JWT** (`PyJWT`), stateless. Payload is `{sub, iat, exp}` —
  the learner id plus timestamps only. No profile data inside tokens.
- Secret: `AUTH_SECRET_KEY` env var (`app/api/auth.py`
  `resolve_auth_secret()`). Resolution order — (1) a non-blank
  `AUTH_SECRET_KEY` is used in any environment; (2) `APP_ENV` set to
  `development`/`dev`/`local` with no secret → a random **ephemeral**
  development-only secret (warning logged; all tokens die on restart);
  (3) anything else (including `APP_ENV` unset) → **`AuthSecretError` at
  startup — fail closed**. There is no hardcoded fallback secret in any
  environment. Shared environments must set a real secret.
- Expiry: `AUTH_TOKEN_EXPIRY_MINUTES` (default 1440 = 24h).
- Minimum password policy: length >= 8. No enterprise rules.
- Login failures return a generic `401 Invalid authentication credentials`
  for both unknown email and wrong password (no account enumeration).

Onboarding compatibility: `POST /api/profile/create` (public, unchanged
product flow) accepts optional `email` + `password` and returns
`access_token` when a credential is established. Credential-less creates
still work for legacy/demo callers, but protected endpoints require a token.

`POST /api/profile/extract` is stateless LLM extraction (no learner data) and
stays public. `POST /api/path/generate` is a pure stateless calculator (client
supplies its own skill vectors, no stored learner data) and stays public.

## 2. Identity resolution

`get_current_learner()` (`app/api/deps.py`): reads the `Authorization: Bearer`
token → validates signature/expiry → loads the learner row → returns it.
Missing, malformed, expired, or orphaned (deleted learner) credentials all
produce a generic **401** with no implementation leakage (no tracebacks, no
JWT internals, no DB paths). There is **no fallback learner**.

Helpers in the same module:

- `require_self_or_404(client_id, current)` — resolves the effective learner
  id. Omitted or equal → server identity. Different → **403**.
- `require_owned_attempt(attempt.learner_id, current, aid)` — assessment
  ownership → **404** (see §4).

## 3. Protected endpoints

Every route below requires `get_current_learner` and operates on the
server-derived id:

| Route | Ownership rule |
|---|---|
| `GET /api/profile/{id}` | self only → 403 |
| `GET /api/progress/{id}`, `/skills`, `/dashboard/{id}`, `/notifications/{id}`, `/certificate/{id}` | self only → 403 |
| `POST /api/progress/activity`, `/complete` | compat `learner_id` validated, writes use server id; mismatch → 403 |
| `POST /api/assessment/start` | compat `learner_id` validated; mismatch → 403 |
| `POST /api/assessment/submit` | attempt must belong to caller → 404, no mutation |
| `GET /api/assessment/{aid}`, `/result` | attempt must belong to caller → 404 |
| `POST /api/adaptation/recalculate` | compat `learner_id` validated; mismatch → 403 |
| `POST /api/ai/explain`, `/tutor` | context built for caller only; mismatch → 403 |

## 4. Ownership policy (403 vs 404)

- **401** — not authenticated.
- **403** — authenticated, but the request names another learner's *identity*
  (path `learner_id` or body `learner_id` differs from the token). The id is
  already known to the caller, so nothing is leaked by refusing loudly.
- **404** — authenticated, but the request guesses another learner's
  *resource id* (`assessment_id`). Confirming existence would leak learner B's
  activity to learner A, so it reads as "not found".

`learner_id` remains accepted as an optional compatibility field on request
schemas so existing clients keep working, but it is **never trusted**: a value
that differs from the authenticated learner is rejected (403), never honored.

## 5. Assessment IDOR protection (on top of 10R.3)

10R.3 owns scoring integrity (server-resolved bar, answers decide, replay
semantics); 10R.4 adds ownership without touching scoring: `submit`, `detail`,
and `result` all check `attempt.learner_id == current.id` *before* any scoring
write or payload read. A cross-learner submit returns 404 with zero state
mutation (no score, no MasteryHistory row).

## 6. Progress / adaptation / AI ownership

All three resolve `learner_id` from the token via `require_self_or_404` and
pass the server id into the unchanged services (`recalculate`, `build_context`,
progress queries). Adaptation math, mastery rules, and AI decision boundaries
are untouched — the LLM remains an explanation/tutoring component over
server-built context.

## 7. Token / configuration approach

Env-driven, following the existing `DATABASE_URL`/`CORS_ORIGINS` pattern (no
new config system): `AUTH_SECRET_KEY`, `AUTH_TOKEN_EXPIRY_MINUTES`,
`APP_ENV` (only consumed as the local-development opt-in in §1), documented
in `backend/.env.example` with placeholders only. `.env` is gitignored; no
secret is committed. Tests inject a non-production
`AUTH_SECRET_KEY` + `APP_ENV=test` via `tests/conftest.py`. CORS is unchanged
(local dev origins + `CORS_ORIGINS` override, documented as
development-appropriate).

## 8. Password storage approach

`learners.email` (unique, nullable) + `learners.password_hash` (nullable) on
the existing `learners` table — no parallel identity table (V1 has one
identity per learner). Nullable so pre-auth demo rows keep working.
`ensure_auth_columns()` backfills the two columns on pre-existing dev
databases at startup. Hashes are bcrypt `$2b$`; responses, tokens, and logs
never carry them.

## 9. Test coverage (`backend/tests/test_phase10r4_security.py`, 15/15)

Isolated temp SQLite DBs per test (10R.2 pattern), learners created
dynamically, no fixed ids, automatic cleanup:

1. unauthenticated sweep over all protected endpoints → 401
2. malformed / wrong-signature / expired tokens → 401 (+ unknown-email login → 401)
3. `/me` returns the calling learner (A→A, B→B)
4. mismatched body `learner_id` → 403; omitted → operates as self only
5. cross-learner assessment detail/result → 404; owner reads fine
6. cross-learner submit → 404 with attempt still `started`, no mastery/progress writes
7. cross-learner progress read/mutate → 403; victim rows untouched
8. cross-learner adaptation → 403
9. cross-learner AI explain/tutor → 403
10. signed token for a deleted learner → 401
11. token payload is `{sub, iat, exp}` only (no profile data)
12. bcrypt hash persisted (not plaintext), verifiable, absent from all responses
13. configured `AUTH_SECRET_KEY` round-trips learner identity end to end
    (HS256 header, payload shape, `/api/auth/me`), in production and
    APP_ENV-unset modes
14. missing/blank secret fails closed outside development; development
    opt-in yields a random ephemeral (never a known) secret
15. source scan — no hardcoded fallback secret exists in the codebase

Legacy suites were given minimal auth wiring only (bearer headers +
credentialed setup helpers); all business assertions are byte-identical.

## 10. Explicitly deferred security work

- OAuth / external identity providers (Google, GitHub, Microsoft)
- Refresh-token rotation (single 24h access token is the V1 mechanism)
- Email verification, password reset, MFA
- RBAC, admin roles, organizations, teams, multi-tenancy
- Production deployment hardening, PostgreSQL/Neon live verification
- Rate limiting / brute-force lockout on `/login`
- Short-lived production secret management (beyond env var)
- `AUTH_SECRET_KEY` length enforcement at startup (warns today via PyJWT)
