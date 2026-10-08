# PathFinder — Architecture

> Single source of truth for system design. The LLM interprets and explains; the backend owns every learning-state decision deterministically.

## What AI does vs what the backend does

**Gemini handles:** natural-language goal understanding · learner profile extraction (`POST /api/profile/extract`, 3-layer validation: prompt → filter → Pydantic, constrained to canonical IDs) · explanations (`POST /api/ai/explain`) · tutor responses (`POST /api/ai/tutor`) · contextual feedback.

**Deterministic backend handles (`backend/app/services/`):** skill-gap calculation (`gap = required − current`, ranked by `gap × importance`: critical `1.0`, high `0.85`, medium `0.65`, low `0.40`) · prerequisite resolution (mastery-aware readiness, Kahn ordering, cycle detection) · mastery thresholds · recommendation ranking · roadmap ordering · progress tracking · assessment scoring · mastery calculation · adaptation.

Every AI response is built from deterministic backend context (`ai_context.py`). This separation makes the system more predictable, testable, and explainable than a prompt → roadmap architecture.

## System diagram

```text
                    PATHFINDER
                         │
                         ▼
                 React + Vite
                         │
                      REST API
                         │
                         ▼
                    FastAPI
                         │
        ┌────────────────┼────────────────┐
        ▼                ▼                ▼
   Skill Engine     Learning Engine    AI Service
        │                │                │
   Skill Gaps      Prerequisites       Gemini
   Recommendation  Roadmap             Tutor
   Readiness       Progress
                   Assessment
                        │
                        ▼
                Adaptive Engine
                        │
                        ▼
              PostgreSQL / Neon
              Progress + Mastery
```

Live deployment:

```text
User → Vercel (React SPA) → Render (FastAPI) → Neon PostgreSQL
                                                  ↘ Gemini (understand / explain only)
```

Authority flow:

```text
              Gemini
                │
        Understand / Explain
                │
                ▼
          Backend Engine
                │
    ┌───────────┼───────────┐
    ▼           ▼           ▼
  Gap     Prerequisite   Mastery
    │           │           │
    └───────────┼───────────┘
                ▼
           Learning Path
```

## Engines

| Engine | Location | Owns |
|--------|----------|------|
| Skill gap | `services/skills/` | gaps + priority scores |
| Recommendation | `services/recommendation/` | deterministic ranking |
| Path | `services/path/` | prerequisite-aware sequence |
| Resources | `services/resources/` | 50/20/20/10 matcher over 8 curated resources |
| Roadmap | `services/roadmap/` | dependency-layered phases, milestones, ETA |
| Assessment | `services/assessment/` | bank, scoring, 30/70 mastery blend |
| Adaptation | `services/adaptation/` | recalculation + `cleared_skills` |
| AI | `services/ai/` | Gemini extraction, explanations, tutor context |

## Data catalog (`backend/data/`)

77 skills (`skills_catalog.json`, single source of truth) · 5 careers (`careers.json`; GenAI Engineer flagship, 26 skills) · 70 career-skill rows · 65 prerequisite edges (`hard`/`soft`) · 8 resources · 20 assessment questions / 6 skills. Integrity rule: `career_skills.skill_id` and `prerequisites.*` must exist in the catalog.

## API overview

Interactive docs at `http://127.0.0.1:8000/docs`. Prefixes wired in `backend/app/main.py`:

| Group | Endpoints |
|-------|-----------|
| Health | `GET /`, `GET /health` |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/forgot-password`, `GET /api/auth/reset-password` (link check), `POST /api/auth/reset-password` |
| Profile | `POST /api/profile/create`, `GET /api/profile/{learner_id}`, `POST /api/profile/extract` |
| Path | `POST /api/path/generate` |
| Progress | `POST /api/progress/activity`, `POST /api/progress/complete`, `GET /api/progress/{learner_id}`, `GET /api/progress/{learner_id}/skills`, `GET /api/progress/dashboard/{learner_id}`, `GET /api/progress/notifications/{learner_id}`, `GET /api/progress/certificate/{learner_id}` |
| Assessment | `POST /api/assessment/start`, `POST /api/assessment/submit`, `GET /api/assessment/{assessment_id}`, `GET /api/assessment/{assessment_id}/result` |
| Adaptation | `POST /api/adaptation/recalculate` |
| AI | `POST /api/ai/explain`, `POST /api/ai/tutor` |

## Project structure

```text
backend/
  app/main.py · app/api/routes/ · app/services/ · app/models/ · app/schemas/
  app/db/database.py   # SQLite/PostgreSQL switch (DATABASE_URL unset → SQLite)
  data/ · tests/ · requirements.txt · .env.example
frontend/
  src/app/ src/pages/ src/components/ src/services/api.ts src/types/api.ts
  vercel.json · package.json · .env.example
docs/                  # architecture.md · product.md · deployment.md · judging.md
screenshots/           # 6-shot capture set (see README)
render.yaml            # Render blueprint (backend)
```

## Design principles

1. Deterministic decisions, AI-assisted understanding.
2. Prerequisites before recommendations.
3. Server-side integrity (identity, scoring, ownership controlled by backend).
4. Adaptive rather than static (assessment results change future recommendations).
5. Vertical product flow (complete learner journey over isolated screens).
