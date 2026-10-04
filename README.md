# PathFinder

**An adaptive learning system that turns a career goal into a prerequisite-aware path — and adapts it as mastery changes.**

> **Status:** deployment-ready, not yet live. Backend (`83` pytest tests) + frontend typecheck pass locally. Render/Vercel/Neon config exists (`render.yaml`, `frontend/vercel.json`) but no live environment has been smoke-tested yet.

## Contents

- [Quickstart](#quickstart)
- [How it works](#how-it-works)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [API overview](#api-overview)
- [Environment variables](#environment-variables)
- [Testing](#testing)
- [Deployment](#deployment)
- [Docs](#docs)
- [License](#license)

## Quickstart

Prerequisites: Python 3.11+, Node.js (npm), and optionally a Gemini API key (only for `/extract`, `/explain`, `/tutor` — deterministic engines work without it).

**1. Backend:**

```bash
cd backend
python -m venv venv
# Windows:
venv\Scripts\activate
# macOS/Linux:
# source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env  # Windows: copy .env.example .env — then set values, never commit .env
uvicorn app.main:app --reload  # http://127.0.0.1:8000 (docs at /docs)
```

**2. Frontend:**

```bash
cd frontend
npm install
cp .env.example .env  # Windows: copy .env.example .env (VITE_API_BASE_URL=http://127.0.0.1:8000)
npm run dev  # http://localhost:5173
```

**3. Try it (no auth needed for path generation):**

```bash
curl -X POST http://127.0.0.1:8000/api/path/generate -H "Content-Type: application/json" -d "{\"current_skills\":{\"python\":80},\"career_requirements\":[{\"skill_id\":\"python\",\"required_mastery\":70,\"importance\":\"high\"},{\"skill_id\":\"rag_fundamentals\",\"required_mastery\":75,\"importance\":\"critical\"}],\"prerequisites\":[{\"skill_id\":\"rag_fundamentals\",\"prerequisite_skill_id\":\"llm_fundamentals\",\"type\":\"hard\"}]}"
# → {"skill_gaps":[{"skill_id":"rag_fundamentals",...,"gap":75,...}],"recommendations":[{"skill_id":"rag_fundamentals",...,"readiness":"blocked","blocked_by":["llm_fundamentals"]}],...}
```

Full demo: register at `/login` → create profile (form or NL extract) → generate path → take an assessment → watch mastery + roadmap update → ask the tutor why.

## How it works

```mermaid
flowchart LR
    G[Goal] --> P[Profile] --> SG[Skill Gap] --> PR[Prereqs] --> R[Path] --> L[Learn] --> A[Assess] --> M[Mastery] --> AD[Adapt] --> UP[Updated Path] --> L
```

- **Backend decides, LLM explains.** Gaps (`required − current`, ranked by `gap × importance`), prerequisite readiness (Kahn ordering + cycle detection), mastery blend (`0.3 × previous + 0.7 × quiz`), and adaptation are deterministic engines in `backend/app/services/`. Gemini only does NL extraction (`POST /api/profile/extract`) and explanations (`POST /api/ai/explain`, `/tutor`) grounded in backend context.
- **Prerequisites are mastery-aware.** 65 edges over the 77-skill catalog. A skill is `ready` only when its prerequisites meet required mastery, else `blocked` with reasons (e.g. RAG waits on embeddings → vector DB → retrieval).
- **Assessment closes the loop.** `POST /api/assessment/submit` updates mastery, records `MasteryHistory(source=quiz)`, and can return recalculated gaps/path/roadmap inline. `POST /api/adaptation/recalculate` reports `cleared_skills`.

Auth: JWT (HS256, bcrypt, 24h default). Learner-scoped routes derive identity from the token; cross-learner access returns `403`/`404`. `AUTH_SECRET_KEY` is fail-closed outside local dev.

## Tech stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18, Vite 5, TypeScript (strict), React Router 6, `fetch` client, plain CSS |
| Backend | Python 3.11+ (Render pins 3.13.0), FastAPI, Pydantic v2, SQLAlchemy 2.0 |
| Database | SQLite locally (`backend/pathfinder.db`) · PostgreSQL via Neon in production (`DATABASE_URL`) |
| AI | Google Gemini (`google-genai`) — only provider |
| Auth | PyJWT (HS256), bcrypt |
| Deploy | Vercel (frontend) · Render (backend, `render.yaml`) · Neon (PostgreSQL) |

## Project structure

```text
backend/
  app/main.py                # FastAPI app, CORS, router wiring
  app/api/routes/            # auth, profile, path, progress, assessment, adaptation, ai_tutor
  app/services/              # prerequisites, skills, recommendation, path, resources, roadmap, assessment, adaptation, ai
  app/db/database.py         # SQLite/PostgreSQL switch (DATABASE_URL unset → SQLite)
  data/                      # skills_catalog, careers, career_skills, prerequisites, resources, assessments
  tests/                     # pytest suite
  requirements.txt  .env.example
frontend/
  src/app/ src/pages/ src/components/ src/services/api.ts src/types/api.ts
  vercel.json  package.json  .env.example
render.yaml                  # Render blueprint (backend service)
StepsDone.md                 # build log
Projectdocs(PR)/             # product notes, roadmap, Q&A (historical — root README is current)
```

## API overview

Interactive docs at `http://127.0.0.1:8000/docs`. Verified route prefixes in `backend/app/main.py`:

| Group | Endpoints |
|-------|-----------|
| Health | `GET /`, `GET /health` |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` |
| Profile | `POST /api/profile/create`, `GET /api/profile/{learner_id}`, `POST /api/profile/extract` |
| Path | `POST /api/path/generate` |
| Progress | `POST /api/progress/activity`, `POST /api/progress/complete`, `GET /api/progress/{learner_id}`, `GET /api/progress/{learner_id}/skills`, `GET /api/progress/dashboard/{learner_id}`, `GET /api/progress/notifications/{learner_id}`, `GET /api/progress/certificate/{learner_id}` |
| Assessment | `POST /api/assessment/start`, `POST /api/assessment/submit`, `GET /api/assessment/{assessment_id}`, `GET /api/assessment/{assessment_id}/result` |
| Adaptation | `POST /api/adaptation/recalculate` |
| AI | `POST /api/ai/explain`, `POST /api/ai/tutor` |

Catalog (from `backend/data/` — recheck with `python -c "import json;print(len(json.load(open('backend/data/skills_catalog.json'))))"`): 77 skills, 5 careers, 70 career-skill rows, 65 prerequisite edges, 8 resources, 20 assessment questions across 6 skills.

## Environment variables

Names only — never commit values. See `backend/.env.example`, `frontend/.env.example`.

| Variable | Required? | Purpose |
|----------|-----------|---------|
| `DATABASE_URL` | Prod only | Neon PostgreSQL string; unset → local SQLite |
| `GEMINI_API_KEY` | For AI features only | Profile extraction, tutor, explanations |
| `AUTH_SECRET_KEY` | Outside local dev (fail-closed) | HS256 signing secret; `APP_ENV=development` allows ephemeral local secret |
| `APP_ENV` | No | Set `development` locally only; never in shared/prod |
| `AUTH_TOKEN_EXPIRY_MINUTES` | No | Default `1440` (24h) |
| `CORS_ORIGINS` | Prod only | Extra frontend origins; localhost always allowed |
| `VITE_API_BASE_URL` (frontend) | No | Backend URL; defaults to `http://127.0.0.1:8000` |

## Testing

```bash
cd backend
python -m pytest -q            # backend suite (83 tests at last local pass)
cd ../frontend
npm run typecheck              # strict tsc -b
npm run build                  # typecheck + vite build
```

If counts change, verify against source rather than this file: JSON must parse and `career_skills.skill_id` / `prerequisites.*` must exist in `skills_catalog.json`.

## Deployment

- `render.yaml` declares the backend (`rootDir: backend`, `uvicorn app.main:app`, `healthCheckPath: /health`); secrets (`DATABASE_URL`, `GEMINI_API_KEY`, `CORS_ORIGINS`, `AUTH_SECRET_KEY`) are dashboard-only (`sync: false`).
- `frontend/vercel.json` builds `dist/` with SPA rewrites; set `VITE_API_BASE_URL` to the Render URL.
- SQLite is local-only (Render filesystem is ephemeral) — production must set `DATABASE_URL`.
- Remaining manual steps: create Neon project → apply Render blueprint → deploy Vercel (`root: frontend`) → set secrets → smoke test (`/health` → profile → path → assessment → adaptation → tutor).

## Docs

- `StepsDone.md` — build log and verification history
- `backend/docs/` — phase and interview-prep notes
- `Projectdocs(PR)/` — product overview, roadmap, Q&A (historical context)
- `PATHFINDER_PROJECT_OVERVIEW.md`, `Phase_2A_Learner_Profile.md` — design background

## License

MIT — see [LICENSE](LICENSE).
