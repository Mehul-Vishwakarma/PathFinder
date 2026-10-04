# Phase 10R.3 — Assessment Integrity Recovery

Status: complete (branch `phase10r3-assessment-integrity`). Scope: assessment
requirement/scoring/mastery/submission/result consistency only. No
authentication, no authorization, no deployment, no prerequisite /
recommendation / roadmap changes.

## Audit verdict (verified against code, not assumed)

| Finding | Status | Evidence / resolution |
| --- | --- | --- |
| Client controlled `required_mastery` | CONFIRMED | `AssessmentStartRequest.required_mastery` (0..100, default 70) passed straight through `routes/assessment.py` into `AssessmentAttempt.required_mastery`. Removed: schema field deleted, server resolves. |
| Duplicate mastery algorithm | PARTIALLY CONFIRMED | Quiz blend `0.3*prev+0.7*pct` existed inline in `submit_assessment` AND gap/status math duplicated in `GET /result` route. Consolidated into canonical helpers. The `+10 cap 100` progress updater (`source="resource_completion"`) is a separate domain algorithm, intentionally untouched. The `calculate_skill_gaps` clone in `path_generator.py` is dead code in the roadmap generator — out of scope, left alone. |
| Resubmission skew | CONFIRMED | Re-POST recomputed `feedback`/`correct` from the *new* answers while percentages stayed frozen. Fixed: resubmit returns stored numbers with `feedback=[]`. |
| `GET /{id}` vs `GET /result` total mismatch | CONFIRMED | Detail used bank-filtered count, result used snapshot count. Fixed: both use persisted `question_id_list` length. |
| Fake score/mastery accepted | NOT CONFIRMED | Submit schema never had score/mastery fields; Pydantic ignores extras. Proven by regression test, no schema change needed. |
| Invalid question accepted | NOT CONFIRMED | Already rejected (`ValueError` → 400). Proven by regression test, unchanged. |

## Authoritative required-mastery source

`backend/data/career_skills.json` via `load_career_requirements()` (`app/data_loader.py`) —
the same rows adaptation/recommendation consume, so the quiz bar can never
drift from the roadmap bar. Examples: `genai_engineer/python=70`,
`llm_fundamentals=75`, `embeddings=65`, `rag_fundamentals=75`.

The `CareerSkill` SQL table is orphaned legacy (integer FKs, never queried);
it was NOT promoted and NOT wired in — reuse, not reinvention.

Resolution (`resolve_required_mastery`, `assessment_service.py`):

```text
start {skill_id, target_career?}
  → career known + covers skill → JSON value
  → unknown career → 404 (consistent with adaptation/submit)
  → otherwise → server DEFAULT_REQUIRED_MASTERY = 70.0
```

The stored `AssessmentAttempt.required_mastery` is always the server value.

## Scoring / mastery source of truth

Canonical helpers in `app/services/assessment/assessment_service.py`:

* `calculate_percentage(correct, total)` — exact count → percent
* `calculate_mastery(previous, percentage)` — `0.3*prev + 0.7*pct`, rounded, clamped — the ONLY assessment-mastery formula
* `mastery_gaps(required, prev, new)` — `gap_before/gap_after/status`
* `stored_result_payload(attempt)` — THE persisted-result reader, shared by
  resubmitted `POST /submit` and `GET /{id}/result`

The LLM never decides score, mastery, pass/fail, bars, or readiness.

## Submission semantics

`POST /api/assessment/submit` accepts answers only:

```text
{assessment_id, answers[{question_id, selected_index}], target_career?, hours_per_week?}
```

* attempt must exist (404), answers validated against the persisted question
  snapshot (unknown qid / out-of-range index → 400), missing answers count as
  incorrect, score/mastery derived server-side, extra fields ignored.
* MasteryHistory (`source="quiz"`) appended exactly once; adaptation recalc
  runs inline only when `target_career` present.

## Resubmission behavior (documented, tested)

```text
already submitted → HTTP 200 replay of STORED numbers, feedback=[]
```

No double mastery write, no overwrite. Rationale: retry-safe (a network retry
after a successful submit reads success, not an error); per-question feedback
is delivered once in the first response because V1 stores outcomes, not answer
sheets — same reason `GET /result` returns `feedback=[]`.

## Persisted result behavior

```text
submitted attempt → stored score/mastery/required → result endpoint
```

`GET /{id}/result` and resubmitted `POST /submit` share
`stored_result_payload()` — identical numbers guaranteed. `GET /{id}` reports
the persisted snapshot count and stored score; unsubmitted attempts get 400 on
`/result`.

## Client contract

Allowed to submit: `learner_id` + `skill_id` + `num_questions` (start);
`assessment_id` + `answers` + optional `target_career`/`hours_per_week`
(submit, for inline adaptation). Cannot control: `required_mastery`, `score`,
`percentage`, `previous/new_mastery`, gaps, `status`, `passed`.

## Deferred to Phase 10R.4+ (explicitly NOT implemented)

Authentication, authorization/ownership enforcement for assessment IDs, JWT,
sessions, Neon/PostgreSQL live verification, deployment. Phase 10R.3 is
database + determinism integrity only — it does not claim any identity or
access control.

## Tests

`backend/tests/test_phase10r3_assessment.py` (isolated temp DBs, never
`pathfinder.db`): t1 bar ignored, t2 JSON bar + unknown-career 404, t3 fake
score ignored, t4 fake mastery ignored, t5 bad qid 400, t6 resubmit replay +
single history row, t7 GET==submit numbers, t8 history blend, t9 unit locks on
the canonical formula. Phase 6 `start_quiz` helper updated to the new contract
(`target_career`, no client bar); t6/t7 numeric assertions unchanged because
`rag_fundamentals/genai_engineer=75` matches the old client-sent value.
