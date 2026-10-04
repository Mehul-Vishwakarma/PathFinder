# PATHFINDER

**AI-Powered Personalized Learning Path Recommender**

PathFinder turns a career goal into a prerequisite-aware learning path — and adapts it as mastery changes. It models what the learner already knows, determines what is missing, respects prerequisite relationships, measures mastery, and changes the learning sequence as the learner improves.

```text
Goal
 ↓
AI Profile Understanding
 ↓
Skill Gap Analysis
 ↓
Prerequisite-Aware Roadmap
 ↓
Learning + Resources
 ↓
Assessment
 ↓
Mastery Update
 ↓
Adaptive Roadmap
 ↓
AI Explanation
```

> **Status:** V1 engineering complete and locally verified — `83` backend tests passing, frontend typecheck + build green. Deployment config (Render/Vercel/Neon) is in place; live-environment smoke test is still pending, so no live demo URL is claimed yet.

[GitHub](https://github.com/mehulvish13/PathFinder) · [Architecture](#system-architecture) · [Screenshots](#screenshots) · Live Demo — *pending deploy verification (see [Deployment](#deployment))*

## Why PathFinder is different

```text
Generic recommender:     Goal → AI → Course Recommendations

PathFinder:              Goal → Learner State → Skill Gap → Prerequisites
                         → Priority → Learning Path → Assessment
                         → Mastery → Adaptation
```

Most platforms recommend courses. PathFinder answers five questions instead:

1. Where does the learner want to go?
2. What does the learner already know?
3. What skills are missing?
4. What must be learned first?
5. How should the path change after the learner demonstrates mastery?

## What AI does vs what the backend does

The LLM is **not** the source of truth for learning decisions. That separation is the core engineering story — more predictable, testable, and explainable than prompt → roadmap.

**Gemini handles:**

- natural-language goal understanding
- learner profile extraction (`POST /api/profile/extract`)
- explanations (`POST /api/ai/explain`)
- tutor responses (`POST /api/ai/tutor`)
- contextual feedback

**Deterministic backend handles (`backend/app/services/`):**

- skill-gap calculation (`gap = required_mastery − current_mastery`, ranked by `gap × importance`)
- prerequisite resolution (mastery-aware readiness, Kahn ordering, cycle detection)
- mastery thresholds and recommendation ranking
- roadmap ordering and progress tracking
- assessment scoring and mastery calculation (`0.3 × previous + 0.7 × quiz`)
- adaptation (post-assessment recalculation + `cleared_skills`)

Every AI response is grounded in backend context (`ai_context.py`); the profile extractor can only emit canonical skill/career IDs.

## Prerequisite-aware learning

Skills sit in a directed graph (65 edges over 77 skills). A skill is `ready` only when its prerequisites meet required mastery — otherwise `blocked` with reasons.

```text
Python → ML Fundamentals → LLM Fundamentals → Embeddings
   → Vector Databases → RAG → Agents
```

A learner asking for RAG with weak embeddings is told to build embeddings first, with the reason attached to the step.

## Adaptive learning (the money shot)

```text
BEFORE                    ASSESSMENT              AFTER
LLM Fundamentals            ↓                   LLM Fundamentals ✓
    ↓                   Mastery changes              ↓
Embeddings          (54% → 72% example)         Embeddings ✓
    ↓                                         RAG →
RAG
```

A quiz submission updates mastery, records `MasteryHistory(source=quiz)`, and recalculates gaps/path/roadmap — then the tutor explains *"Why did my roadmap change?"* from real learner state. That loop is the demo: static roadmaps don't do this.

## Assessment + mastery

- 20 questions across 6 skills (`python`, `embeddings`, `llm_fundamentals`, `prompt_engineering`, `vector_databases`, `rag_fundamentals`)
- Server-controlled required mastery (client values never trusted); answers never leaked before submit
- Persisted attempts; duplicate/replay submits are idempotent (stored aggregates returned, no double-counted history)
- Canonical blend: `new_mastery = round(0.3 × previous + 0.7 × assessment_percentage, 2)`
- `POST /api/assessment/submit` accepts optional `target_career`/`hours_per_week` and returns updated `adaptation` inline — no second call needed

## Security

Added in the 10R.4 hardening cycle; enforced, not decorative:

```text
Authentication
├── Registration / Login (generic 401 — no user-enumeration oracle)
├── JWT (HS256 bearer, 24h default) + bcrypt password hashing
├── Server-derived learner identity (token, never client-supplied IDs)
├── Resource ownership checks + IDOR protection (403/404, never leaks)
└── Fail-closed production secrets (missing AUTH_SECRET_KEY → startup error)
```

No secrets, API keys, or credentials are committed. Verify with `git ls-files | findstr .env` (only `*.example` files) and by inspecting `git diff --cached` before commit.

## System architecture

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

Live architecture:

```text
User → Vercel (React SPA) → Render (FastAPI) → Neon PostgreSQL
                                                  ↘ Gemini (understand / explain only)
```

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

## Technical highlights

| Area | Implementation |
|------|----------------|
| Frontend | React 18 + Vite 5 + TypeScript (strict) |
| Backend | FastAPI + Pydantic v2 |
| Database | PostgreSQL / Neon (prod) · SQLite (local) |
| AI | Gemini only (no Groq provider in code) |
| Authentication | JWT + bcrypt, ownership + IDOR checks |
| Skill engine | Deterministic gap engine (`gap × importance`) |
| Prerequisites | Dependency graph + topological ordering |
| Assessment | Server-controlled scoring, idempotent submit |
| Mastery | `0.3 × previous + 0.7 × quiz`, history recorded |
| Adaptation | Dynamic roadmap recalculation + `cleared_skills` |
| Deployment | Vercel + Render + Neon |
| Testing | pytest (83) + frontend typecheck/build |

## Testing evidence

```text
Backend (pytest)
✓ 83 automated tests
✓ Authentication tests (register/login/me, generic 401)
✓ Authorization / IDOR tests (ownership, 403/404)
✓ Prerequisite tests (ordering, readiness, cycle detection)
✓ Assessment integrity tests (no leak, idempotent replay, server bar)
✓ Database integrity tests (FK enforcement, persistence, isolation)
✓ Adaptation tests (strong + weak performance directions)

Frontend
✓ TypeScript strict typecheck (tsc -b)
✓ Production build (vite build)
```

Run it: `cd backend && python -m pytest -q` · `cd frontend && npm run typecheck && npm run build`.

## API overview

Interactive docs at `http://127.0.0.1:8000/docs`. Route prefixes verified in `backend/app/main.py`:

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

Catalog (from `backend/data/`): 77 skills · 5 careers (GenAI Engineer flagship, 26 skills) · 70 career-skill rows · 65 prerequisite edges · 8 resources · 20 questions / 6 skills.

## Quickstart

Prerequisites: Python 3.11+, Node.js (npm). Gemini key only needed for `/extract`, `/explain`, `/tutor`.

```bash
cd backend
python -m venv venv
venv\Scripts\activate        # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
copy .env.example .env       # macOS/Linux: cp — then set values, never commit .env
uvicorn app.main:app --reload   # http://127.0.0.1:8000
```

```bash
cd frontend
npm install
copy .env.example .env       # VITE_API_BASE_URL=http://127.0.0.1:8000
npm run dev                  # http://localhost:5173
```

Try it (verified against the current backend):

```bash
curl -X POST http://127.0.0.1:8000/api/path/generate -H "Content-Type: application/json" -d "{\"current_skills\":{\"python\":80},\"career_requirements\":[{\"skill_id\":\"python\",\"required_mastery\":70,\"importance\":\"high\"},{\"skill_id\":\"rag_fundamentals\",\"required_mastery\":75,\"importance\":\"critical\"}],\"prerequisites\":[{\"skill_id\":\"rag_fundamentals\",\"prerequisite_skill_id\":\"llm_fundamentals\",\"type\":\"hard\"}]}"
# → {"skill_gaps":[{"skill_id":"rag_fundamentals",...,"gap":75}],"recommendations":[{"skill_id":"rag_fundamentals",...,"readiness":"blocked","blocked_by":["llm_fundamentals"]}],...}
```

Demo script: register at `/login` → create profile → generate path → inspect gaps/roadmap → take assessment → watch mastery + roadmap update → ask the tutor why.

## Environment variables

Names only — never commit values (`backend/.env.example`, `frontend/.env.example`).

| Variable | Required? | Purpose |
|----------|-----------|---------|
| `DATABASE_URL` | Prod only | Neon PostgreSQL string; unset → local SQLite |
| `GEMINI_API_KEY` | AI features only | Extraction, tutor, explanations |
| `AUTH_SECRET_KEY` | Outside local dev (fail-closed) | HS256 secret; `APP_ENV=development` allows ephemeral local secret |
| `APP_ENV` | No | `development` locally only; never in shared/prod |
| `AUTH_TOKEN_EXPIRY_MINUTES` | No | Default `1440` (24h) |
| `CORS_ORIGINS` | Prod only | Deployed frontend URL; localhost always allowed |
| `VITE_API_BASE_URL` | No | Backend URL (default `http://127.0.0.1:8000`) |

## Deployment

```text
Frontend → Vercel (static dist/, SPA rewrites — frontend/vercel.json)
Backend  → Render  (render.yaml blueprint, healthCheckPath: /health)
Database → Neon PostgreSQL (DATABASE_URL; SQLite is local-only — Render FS is ephemeral)
AI       → Gemini
```

Secrets (`DATABASE_URL`, `GEMINI_API_KEY`, `CORS_ORIGINS`, `AUTH_SECRET_KEY`) are dashboard-only (`sync: false`). Remaining steps: create Neon project → apply Render blueprint → deploy Vercel (`root: frontend`, `VITE_API_BASE_URL` = Render URL) → set secrets → smoke test (`/health` → profile → path → assessment → adaptation → tutor).

## Screenshots

> Status: capture pending — the table below is the shot list. Images live at `docs/screenshots/NN-*.png` and render here once added. No mockups: every shot must come from a running build.

| # | Shot | Must show |
|---|------|-----------|
| 1 | Landing / onboarding (`01-landing.png`) | Goal input entry point |
| 2 | Learner profile (`02-profile.png`) | Extracted/structured profile for a GenAI Engineer goal |
| 3 | Skill-gap analysis (`03-gaps.png`) | Bars e.g. Python 82%, LLM Fundamentals 42%, Embeddings 28%, RAG 15% |
| 4 | Prerequisite roadmap (`04-roadmap.png`) | `Python → LLM Fundamentals → Embeddings → Vector DB → RAG → Agents` ordering |
| 5 | Assessment + mastery (`05-assessment.png`) | Score 8/10 with mastery before 54% → after 72% |
| 6 | Before/after + explanation (`06-before-after.png`) | Cleared skills, updated roadmap, tutor answer to "Why did my roadmap change?" |

Shot 6 is the money shot — it proves adaptation, not just a chatbot.

## Known limitations

Deliberate V1 scope, not missing core functionality:

- curated resource catalog (8 resources) — no dynamic web discovery
- V1 career/skill dataset (77 skills, 5 careers)
- Gemini-dependent AI features (deterministic engines work without a key)
- no full RAG knowledge system yet (AI is prompting over backend context)
- prototype-oriented analytics; no advanced recommendation ML model
- managed/free-tier deployment (Render ephemeral FS → Neon required)
- no Alembic migrations yet (V1 `create_all`; schema evolution should move to migrations)

## Out of scope (frozen)

Not building now — the MVP blueprint treated these as out of scope, and they stay frozen:

Qdrant · full RAG · voice assistant · mobile app · admin dashboard · more careers · web crawling · recommendation ML · microservices · Kubernetes · fancy graph visualization.

Priority is the adaptive loop, not infrastructure complexity.

## Docs

- `StepsDone.md` — build log and verification history
- `backend/docs/` — phase notes and interview prep
- `Projectdocs(PR)/` — historical product notes (archived; root README is current)
- `PATHFINDER_PROJECT_OVERVIEW.md`, `Phase_2A_Learner_Profile.md` — design background

## License

MIT — see [LICENSE](LICENSE).
