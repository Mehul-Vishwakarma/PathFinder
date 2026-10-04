# Phase 10R.2 — Learner Persistence + Database Correctness

Status: complete (branch `phase10r2-db-correctness`). Scope: database
correctness and persistence only. No authentication, no deployment, no
changes to recommendation/prerequisite/roadmap intelligence.

## Audit verification (verified against code, not assumed)

| Finding | Status | Evidence / resolution |
| --- | --- | --- |
| `/profile/create` not persisting | CONFIRMED | Endpoint returned the Pydantic echo only. Now persists a `Learner` row + seeds `MasteryHistory` from self-assessed skills, and returns a real `learner_id`. |
| Relational learner tables not source of truth | NOT CONFIRMED | `Learner` is a real SQLAlchemy table; all learner-owned tables FK to `learners.id`. Ownership was fine; the write path was missing. |
| Orphan learner references possible | CONFIRMED | Routes accepted arbitrary `learner_id`. Endpoints that receive a `learner_id` now 404 via `require_learner` (`app/api/deps.py`). |
| SQLite hides FK problems | CONFIRMED | `PRAGMA foreign_keys` was never set. Now enabled for every SQLite connection via an engine `connect` event listener (`app/db/database.py`). PostgreSQL is unaffected (native enforcement). |
| `create_all()` used | CONFIRMED | Retained (see migration decision below). |
| No migration system | CONFIRMED | See decision below. |
| JSON vs SQL ownership unclear | PARTIALLY CONFIRMED | Ownership was already split sensibly; it is now documented explicitly (below). |
| Fresh-DB behavior differs | CONFIRMED | Old tests depended on leftover dev-DB rows. Fixed via `tests/conftest.py` (temp DB per session) and explicit seeding; `test_5` in the new suite proves the empty-DB flow end to end. |

## Source of truth (final ownership model)

```text
Relational DB (SQLAlchemy, source of truth for learner state)
├── learners            identity: name, goal, experience_level, hours_per_week
├── progress            per-resource completion (unique learner+resource)
├── mastery_history     longitudinal mastery per skill (canonical string IDs)
├── assessment_attempts quiz snapshots + blended scores
├── activities          resource interaction log
└── learner_skills      legacy join table (integer skill FK)

Curated JSON (data_loader.py, source of truth for catalog)
├── skills_catalog.json skill vocabulary
├── careers.json        career definitions
├── career_skills.json  required mastery per career
├── prerequisites.json  prerequisite graph
├── resources.json      learning resources
└── assessments.json    question bank
```

Rule: exactly one authoritative source per kind of data. Learner state is
never mirrored into JSON; catalog data is never loaded from SQL.

## Migration decision

`create_all()` is retained for V1: the schema is simple, fresh-database init
is proven by tests, there is no production database to migrate, and no schema
evolution has occurred yet. Introducing Alembic is deferred until the first
post-deployment schema change is actually required. This limitation is
explicit; revisit before any destructive schema change.

## FK behavior

- SQLite: `PRAGMA foreign_keys=ON` on every connection (app + tests).
  Orphan writes raise `IntegrityError`; endpoints return 404 before ever
  attempting an orphan write.
- PostgreSQL: FKs enforced natively; the pragma is never sent to non-SQLite
  backends.
- Catalog joins (skill IDs, resource IDs) remain string IDs in JSON — no SQL
  FK to the legacy integer `skills` table — intentionally unchanged.

## Endpoint boundary: learner_id vs assessment_id

Currently protected (endpoints that receive `learner_id` from the client):
`require_learner` 404s before any read/write of learner-specific state.

Assessment endpoints (`GET /api/assessment/{assessment_id}` and
`GET .../result`) are addressed by `assessment_id` and receive no learner
identity from the client, so `require_learner` does not apply to them. Their
integrity is guaranteed by the real foreign key
`AssessmentAttempt.learner_id -> learners.id`: an attempt row cannot exist
for a nonexistent learner (proven by test t4b).

Deferred security: cross-learner ownership enforcement for assessment IDs
(i.e. an authenticated user reading another learner's attempt by guessing its
ID) is an authentication/authorization concern and is intentionally NOT
implemented in Phase 10R.2. It belongs to the future auth phase.

## PostgreSQL verification status

Verified statically: `postgres://` → `postgresql://` normalization, SQLite-only
`check_same_thread`, `pool_pre_ping` portability, `psycopg2-binary` present,
models use portable types.

**UNVERIFIED WITHOUT LIVE POSTGRESQL**: actual connection, `create_all()` on
PostgreSQL, and end-to-end behavior on Neon. No Neon project was created and
nothing was deployed, per phase scope.

## Tests

`backend/tests/test_phase10r2_database.py` (isolated temp DBs, never
`pathfinder.db`): t1 profile persistence, t2 round trip, t3 invalid learner
→ 404 across 9 endpoints, t4 FK rejects orphan, t5 fresh-DB end-to-end,
t6 two-learner isolation. Plus `tests/conftest.py` which redirects the whole
pytest session to a temp DB — this fixes the known Phase 6 `test_2`
contamination (15 rows vs 1) without changing any Phase 6 logic or
assertions. Phase 6/7 seed helpers now create their learner rows explicitly
(previously they silently relied on leftover dev-DB rows).

Repeatability: full suite run 3× consecutively, identical results each time.
