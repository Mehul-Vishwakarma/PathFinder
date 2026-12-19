# PathFinder - Architecture

> Single source of truth for system design. The LLM interprets and explains; the backend owns every learning-state decision deterministically.

## What AI does vs what the backend does

**Gemini handles:** natural-language goal understanding · learner profile extraction (`POST /api/profile/extract`, 3-layer validation: prompt → filter → schema, constrained to canonical IDs) · explanations (`POST /api/ai/explain`) · tutor responses (`POST /api/ai/tutor`) · contextual feedback.

**Deterministic backend handles (`server/pathGenerator.ts`, `server/routes/adaptation.ts`):** skill-gap calculation (`gap = required − current`, ranked by `gap × importance`: critical `4`, high `3`, medium `2`, low `1`) · prerequisite resolution (mastery-aware readiness) · mastery thresholds · recommendation ranking · roadmap ordering · progress tracking · assessment scoring · mastery calculation · adaptation.

Every AI response is built from deterministic backend context. This separation makes the system more predictable, testable, and explainable than a prompt → roadmap architecture.

## System diagram

```text
                    PATHFINDER
                         │
                         ▼
                 React + Vite SPA
                         │
                      REST API
                         │
                         ▼
                 Express (Node/TS)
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
              In-memory state store
```

Live deployment:

```text
User → Render (Express serves API + built SPA on one port)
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
                │
                ▼
           Learning Path
```

## Engines

| Engine | Location | Owns |
|--------|----------|------|
| Skill gap | `server/pathGenerator.ts` | gaps + priority scores |
| Recommendation | `server/pathGenerator.ts` | deterministic ranking |
| Path | `server/pathGenerator.ts` | prerequisite-aware sequence |
| Resources | `server/pathGenerator.ts` | curated resources per skill, generic fallback |
| Roadmap | `server/pathGenerator.ts` | 3 dependency-layered phases, milestones, ETA |
| Assessment | `server/routes/assessment.ts` | bank, scoring, mastery blend |
| Adaptation | `server/routes/adaptation.ts` | recalculation + `cleared_skills` |
| AI | `server/routes/ai.ts`, `server/geminiTutor.ts` | Gemini extraction, explanations, tutor context |

## Data catalog (`server/data/`)

5 careers (`careers.json`; GenAI Engineer flagship) · career-skill rows (`career_skills.json`) · prerequisite edges (`prerequisites.json`, `hard`/`soft`) · curated resources (`resources.json`) · assessment questions (`assessments.json`). Integrity rule: `career_skills.skill_id` and `prerequisites.*` must reference known skills.

These JSON files are **seed data only** - they are read at startup and never written back. Learner state (users, skill mastery, progress, assessment records, reset tokens) lives in memory in `server/store.ts` and is **lost on restart**. That is a deliberate demo-mode tradeoff; see README for the implication.

## API overview

The Express app is built once in `server/app.ts` (`createApiApp()`) and mounted both by the Vite dev middleware plugin and the production server, so the route table has exactly one definition.

| Group | Endpoints |
|-------|-----------|
| Health | `GET /health` |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/forgot-password`, `GET /api/auth/reset-password` (link check), `POST /api/auth/reset-password` |
| Profile | `POST /api/profile/create`, `GET /api/profile/:learner_id`, `POST /api/profile/extract` |
| Path | `POST /api/path/generate` |
| Progress | `POST /api/progress/activity`, `POST /api/progress/complete`, `GET /api/progress/:learner_id`, `GET /api/progress/:learner_id/skills`, `GET /api/progress/dashboard/:learner_id`, `GET /api/progress/notifications/:learner_id`, `GET /api/progress/certificate/:learner_id` |
| Assessment | `POST /api/assessment/start`, `POST /api/assessment/submit`, `GET /api/assessment/:assessment_id`, `GET /api/assessment/:assessment_id/result` |
| Adaptation | `POST /api/adaptation/recalculate` |
| AI | `POST /api/ai/explain`, `POST /api/ai/tutor` |
| Contact | `POST /api/contact` (Hire Me form: validation, honeypot, per-IP rate limit, SMTP delivery) |

Unknown `/api/*` paths return a JSON 404 rather than falling through to the SPA.

The public `/hire` page (`src/pages/Hire.tsx`) is a standalone marketing surface served outside the authenticated app shell; it posts to `POST /api/contact` and is listed in the build-time sitemap.

## Project structure

```text
server.ts               # production entry: Express serves API + dist/ on one port
vite.config.ts          # dev entry: Vite + the same Express API as middleware
server/
  app.ts                # createApiApp() - the single route table
  config.ts             # all environment variables, read lazily
  store.ts              # in-memory state + JWT issue/verify
  pathGenerator.ts      # skill gaps, recommendations, path, roadmap
  geminiTutor.ts        # Gemini client
  mailer.ts             # password reset + contact email (SMTP)
  routes/               # auth · demo · profile · path · progress · assessment · adaptation · ai · contact
  data/                 # seed JSON (read-only)
src/
  main.tsx  app/  pages/  components/{common,dashboard,layout}/  services/  styles/  types/
tests/                  # vitest suites (config, pathGenerator, API)
docs/                   # architecture.md · product.md · deployment.md · judging.md
screenshots/            # capture set (see README)
render.yaml             # Render blueprint (Node service)
```

## Design principles

1. Deterministic decisions, AI-assisted understanding.
2. Prerequisites before recommendations.
3. Server-side integrity (identity, scoring, ownership controlled by backend).
4. Adaptive rather than static (assessment results change future recommendations).
5. Vertical product flow (complete learner journey over isolated screens).
6. One definition of the API surface, shared by dev and production.
