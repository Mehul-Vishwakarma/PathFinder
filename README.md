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

> **Status:** V1 engineering complete and locally verified — `93` backend tests passing (83 V1 + 10 demo-session), frontend typecheck + build green. Deployment config (Render/Vercel/Neon) is in place; live-environment smoke test is still pending, so no live demo URL is claimed yet.

[GitHub](https://github.com/mehulvish13/PathFinder) · [Architecture](docs/architecture.md) · [Product](docs/product.md) · [Deployment](docs/deployment.md) · [Judging guide](docs/judging.md) · Live Demo — *pending deploy verification*

---

## Why PathFinder is different

```text
Generic recommender:  Goal → AI → Course Recommendations

PathFinder:           Goal → Learner State → Skill Gap → Prerequisites
                      → Priority → Learning Path → Assessment
                      → Mastery → Adaptation
```

Most platforms recommend courses. PathFinder answers five questions instead:

1. Where does the learner want to go?
2. What does the learner already know?
3. What skills are missing?
4. What must be learned first?
5. How should the path change after the learner demonstrates mastery?

---

## What AI does vs what the backend does

The LLM is **not** the source of truth for learning decisions. That separation is the core engineering story — more predictable, testable, and explainable than prompt → roadmap.

**Gemini handles:**

- natural-language goal understanding
- learner profile extraction (`POST /api/profile/extract`, 3-layer validation: prompt → filter → Pydantic, constrained to canonical IDs)
- explanations (`POST /api/ai/explain`)
- tutor responses (`POST /api/ai/tutor`)
- contextual feedback

**Deterministic backend handles (`backend/app/services/`):**

- skill-gap calculation (`gap = required_mastery − current_mastery`, ranked by `gap × importance`: critical `1.0`, high `0.85`, medium `0.65`, low `0.40`)
- prerequisite resolution (mastery-aware readiness, Kahn ordering, cycle detection)
- mastery thresholds and recommendation ranking
- roadmap ordering and progress tracking
- assessment scoring and mastery calculation (`0.3 × previous + 0.7 × quiz`)
- adaptation (post-assessment recalculation + `cleared_skills`)

Every AI response is built from deterministic backend context (`ai_context.py`). AI is Gemini-only — no Groq provider exists in the codebase.

---

## Prerequisite-aware learning

Skills sit in a directed graph (65 edges over the 77-skill catalog, typed `hard`/`soft`). A skill is `ready` only when its prerequisites meet required mastery — otherwise `blocked` with the unresolved prerequisites listed.

```text
Python
  ↓
Machine Learning
  ↓
Transformers
  ↓
LLM Fundamentals
  ↓
Embeddings
  ↓
Vector Databases
  ↓
Vector Search / Retrieval
  ↓
RAG Fundamentals
```

Concretely: `rag_fundamentals` requires `retrieval` + `llm_fundamentals` (hard); `vector_databases` requires `embeddings` (hard). A learner asking for RAG with zero embeddings mastery is told to build embeddings first — with the reason attached to the step. Ordering uses Kahn topological sorting; `find_prerequisite_cycle` raises an explicit error instead of emitting a fake order.

---

## Adaptive learning (the money shot)

```text
BEFORE                    ASSESSMENT              AFTER
LLM Fundamentals            ↓                   LLM Fundamentals ✓
    ↓                   Mastery changes              ↓
Embeddings          (54% → 72% example)         Embeddings ✓
    ↓                                         RAG →
RAG
```

`POST /api/assessment/submit` accepts optional `target_career`/`hours_per_week` and returns updated `adaptation` inline — a quiz regenerates the roadmap with no second call. `POST /api/adaptation/recalculate` regenerates gaps, recommendations, path, and roadmap from latest mastery, reporting `cleared_skills`. The frontend refetches after every submission, so mastery changes appear without manual reload. Then the tutor explains *"Why did my roadmap change?"* from real learner state.

---

## Assessment + mastery

- **Question bank** — 20 questions across 6 skills (`python`, `embeddings`, `llm_fundamentals`, `prompt_engineering`, `vector_databases`, `rag_fundamentals`) in `backend/data/assessments.json`
- **Start** — `POST /api/assessment/start` (`learner_id`, `skill_id`, `num_questions` 1–10, `required_mastery`). Correct answers are never leaked before submit
- **Server-controlled required mastery** — the pass bar is resolved server-side, never trusted from the client
- **Persisted attempts** — every attempt stored (`AssessmentAttempt`); submissions record `previous_mastery`, `new_mastery`, `gap_before`/`gap_after`
- **Submission integrity** — answers-only submit; duplicate/replay POSTs are idempotent (stored aggregates returned, no double-counted history rows)
- **Mastery formula** (exact, from `assessment_service.py`): `new_mastery = round(0.3 × previous_mastery + 0.7 × assessment_percentage, 2)`
- **Mastery history** — every scoring event appends `MasteryHistory(source=quiz)`, visible per-skill and on the global timeline

---

## Security

Authentication and authorization were added during the 10R recovery phases and are enforced, not decorative:

```text
Authentication
├── Registration / Login (generic 401 — no user-enumeration oracle)
├── JWT (HS256 bearer, 24h default via AUTH_TOKEN_EXPIRY_MINUTES) + bcrypt hashing
├── Server-derived learner identity (from token, never client-supplied IDs)
├── Ownership checks / IDOR protection (403/404, never leaks existence)
├── Server-controlled assessment bar
└── Fail-closed secrets (missing AUTH_SECRET_KEY outside local dev → startup error)
```

No secrets, API keys, JWT secrets, or database credentials are committed. Verify with `git ls-files | findstr .env` (only `*.example` files) and by inspecting `git diff --cached` before commit.

---

## Tech stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18, Vite 5, TypeScript (strict), React Router 6, native `fetch` client, plain CSS |
| Backend | Python 3.11+ (Render pins 3.13.0), FastAPI, Pydantic v2, SQLAlchemy 2.0 |
| Database | SQLite locally (`backend/pathfinder.db`) · PostgreSQL via Neon in production (`DATABASE_URL`) |
| AI | Google Gemini (`google-genai`) — only provider |
| Auth | PyJWT (HS256), bcrypt |
| Deployment | Vercel (frontend) · Render (backend, `render.yaml`) · Neon (PostgreSQL) |
| Testing | pytest (93: 83 V1 + 10 demo-session) + frontend typecheck/build |

---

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

Live deployment:

```text
User → Vercel (React SPA) → Render (FastAPI) → Neon PostgreSQL
                                                  ↘ Gemini (understand / explain only)
```

Authority flow — AI is not the source of truth:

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

---

## Project structure

```text
backend/
├── app/
│   ├── main.py                  # FastAPI app, CORS, router wiring
│   ├── data_loader.py           # canonical catalog loader
│   ├── api/routes/              # auth, profile, path, progress, assessment, adaptation, ai_tutor
│   ├── models/                  # learner, skill, learner_skill, career, career_skill,
│   │                            # prerequisite, activity, progress, mastery_history, assessment
│   ├── schemas/                 # profile, resource, roadmap, progress, assessment, adaptation, auth
│   ├── services/
│   │   ├── prerequisites.py      # readiness, Kahn order, cycle detection
│   │   ├── skills/              # skill gap engine
│   │   ├── recommendation/      # ranking engine
│   │   ├── path/                # learning path generator
│   │   ├── resources/           # resource matcher (50/20/20/10 scoring)
│   │   ├── roadmap/             # roadmap generator (phases/milestones)
│   │   ├── assessment/          # question bank + scoring (30/70 blend)
│   │   ├── adaptation/          # recalculation service
│   │   └── ai/                  # llm_service (Gemini), ai_context
│   └── db/database.py           # env-aware SQLite/PostgreSQL config
├── data/
│   ├── skills_catalog.json      # 77 canonical skills (source of truth)
│   ├── careers.json             # 5 careers
│   ├── career_skills.json        # 70 requirement rows
│   ├── prerequisites.json       # 65 edges (hard/soft)
│   ├── resources.json           # 8 curated resources
│   └── assessments.json         # 20 questions, 6 skills
├── tests/                       # 93 pytest tests (83 V1 + 10 demo-session)
├── docs/                        # phase + interview-prep notes
├── requirements.txt             # direct dependencies only
└── .env.example
frontend/
├── src/app/                     # App.tsx, routes.tsx, LearnerContext.tsx
├── src/pages/                   # Login, Dashboard, Roadmap, Skills, Assessment, Tutor
├── src/components/              # dashboard, roadmap, skills, assessment, tutor, layout, common
├── src/services/api.ts          # centralized API client (ApiError)
├── src/types/api.ts             # mirrors FastAPI response schemas
├── vercel.json                  # SPA rewrites, dist output
├── package.json
└── .env.example
docs/                           # product.md · architecture.md · deployment.md · judging.md
screenshots/                    # 6-shot capture set (pending — see below)
render.yaml                     # Render blueprint (backend service)
```

---

## Career + skill system

Counts from `backend/data/`:

| Artifact | Count |
|----------|-------|
| Skills (`skills_catalog.json`) | **77** |
| Careers (`careers.json`) | **5** |
| Career-skill requirements (`career_skills.json`) | **70** |
| Prerequisite edges (`prerequisites.json`) | **65** |
| Curated resources (`resources.json`) | **8** |
| Assessment questions (`assessments.json`) | **20** across **6** skills |

| Career | Required skills |
|--------|-----------------|
| GenAI Engineer (flagship demo path) | 26 |
| Data Scientist | 12 |
| ML Engineer | 11 |
| Backend Developer | 11 |
| AI Engineer | 10 |

Assessment coverage: `python` (4), `embeddings` (4), `llm_fundamentals` (3), `prompt_engineering` (3), `vector_databases` (3), `rag_fundamentals` (3).

Validate JSON from `backend/`: `python -m json.tool data/<file>.json` — no output = valid.

---

## API overview

Interactive docs at `http://127.0.0.1:8000/docs`. Prefixes wired in `backend/app/main.py`:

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
| Demo | `POST /api/demo/session`, `GET /api/demo/state` |

Demo mode: `POST /api/demo/session` creates an isolated demo learner as a real learner row and returns a normal bearer session through the existing JWT/authorization machinery — no shared demo account, no hardcoded demo password, no reusable login credentials (email/password are NULL, so it can never log in via `/api/auth/login`). Each call creates a fresh learner, cross-session ownership checks (403/404) remain enforced, and the demo runs in the real PathFinder application UI. `GET /api/demo/state` (authenticated) reports whether the caller is a demo learner.

---

## Frontend

React + Vite + TypeScript SPA. The frontend **only displays backend-derived results** — it computes no gaps, priorities, prerequisites, mastery, or roadmaps.

| Screen | Route | What it shows |
|--------|-------|---------------|
| Login | `/login` | Register/login, bearer token via `LearnerContext`; other routes redirect here when unauthenticated |
| Dashboard | `/dashboard` | Welcome header, summary cards, Current Focus, Skill Gaps, Roadmap preview, milestones, Next Action |
| Learning Path | `/roadmap` | Career header, overview stats, phased timeline, step cards with mastery bars, prerequisites, resources, Mark Complete |
| Skill Analysis | `/skills` | Overview, filterable skill list (All / Open gaps / Mastered), skill detail panel, mastery-history timeline |
| Assessment | `/assessment` | Skill picker → one-question-at-a-time quiz → result (`percentage`, `previous/new_mastery`, `gap_before/gap_after`, `ready`/`needs_work`) |
| AI Assistant | `/tutor` | Chat thread + composer; skill-context deep links (`/tutor?skill=<id>`) |

Learner flow: login → create profile (form or NL extract) → generate path → inspect dashboard/roadmap/skills → take assessment → watch mastery and roadmap update → ask the tutor why. Skill-context params are preserved across `/skills` ↔ `/assessment` ↔ `/roadmap` ↔ `/tutor`.

Public visitors start at the landing page (`/`) and can enter the Try Demo flow (`/demo`), which uses the demo session above and then runs the same real application UI.

---

## Demo script (5–7 min full, 2–3 min quick)

1. Enter career goal ("I want to become a GenAI Engineer") → 2. AI extracts profile → 3. Show skill gaps → 4. Show blocked/ready prerequisites → 5. Generate roadmap → 6. Open a milestone → 7. Take assessment → 8. Show mastery change → 9. Show changed roadmap → 10. Ask AI why the roadmap changed.

---

## Quickstart

Prerequisites: Python 3.11+, Node.js (npm). Gemini key only needed for `/extract`, `/explain`, `/tutor` — deterministic engines work without it.

**Backend:**

```bash
cd backend
python -m venv venv
venv\Scripts\activate        # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
copy .env.example .env       # macOS/Linux: cp .env.example .env — then set values, never commit .env
uvicorn app.main:app --reload   # http://127.0.0.1:8000 (docs at /docs)
```

**Frontend:**

```bash
cd frontend
npm install
copy .env.example .env       # macOS/Linux: cp .env.example .env (VITE_API_BASE_URL=http://127.0.0.1:8000)
npm run dev                  # http://localhost:5173
```

**Try it** (verified against the current backend, no auth needed for path generation):

```bash
curl -X POST http://127.0.0.1:8000/api/path/generate -H "Content-Type: application/json" -d "{\"current_skills\":{\"python\":80},\"career_requirements\":[{\"skill_id\":\"python\",\"required_mastery\":70,\"importance\":\"high\"},{\"skill_id\":\"rag_fundamentals\",\"required_mastery\":75,\"importance\":\"critical\"}],\"prerequisites\":[{\"skill_id\":\"rag_fundamentals\",\"prerequisite_skill_id\":\"llm_fundamentals\",\"type\":\"hard\"}]}"
# → {"skill_gaps":[{"skill_id":"rag_fundamentals",...,"gap":75,...}],"recommendations":[{"skill_id":"rag_fundamentals",...,"readiness":"blocked","blocked_by":["llm_fundamentals"]}],...}
```

---

## Environment variables

Names only — never commit values (`backend/.env.example`, `frontend/.env.example`).

| Variable | Required? | Purpose |
|----------|-----------|---------|
| `DATABASE_URL` | Prod only | Neon PostgreSQL string; unset → local SQLite |
| `GEMINI_API_KEY` | AI features only | Extraction, tutor, explanations |
| `AUTH_SECRET_KEY` | Outside local dev (fail-closed) | HS256 secret; `APP_ENV=development` allows ephemeral local secret |
| `APP_ENV` | No | `development` locally only; never in shared/prod |
| `AUTH_TOKEN_EXPIRY_MINUTES` | No | Default `1440` (24h) |
| `CORS_ORIGINS` | Prod only | Deployed frontend URL; localhost always allowed, never `["*"]` |
| `VITE_API_BASE_URL` (frontend) | No | Backend URL (default `http://127.0.0.1:8000`) |

---

## Testing evidence

```bash
cd backend && python -m pytest -q            # 93 tests at last local pass (83 V1 + 10 demo-session)
cd ../frontend && npm run typecheck && npm run build
```

```text
Backend (pytest) — 93 passing (83 V1 + 10 demo-session)
✓ Authentication (register/login/me, generic 401)
✓ Authorization / IDOR (ownership, 403/404)
✓ Prerequisites (ordering, readiness, cycle detection)
✓ Assessment integrity (no leak, idempotent replay, server bar)
✓ Database integrity (FK enforcement, persistence, isolation)
✓ Adaptation (strong + weak performance directions)
✓ Integration / regression
✓ Demo sessions (isolated learner, same JWT/ownership, no credentials, seeded state)

Frontend
✓ TypeScript strict typecheck (tsc -b)
✓ Production build (vite build)
```

---

## Deployment

```text
Frontend → Vercel (static dist/, SPA rewrites — frontend/vercel.json)
Backend  → Render  (render.yaml blueprint, healthCheckPath: /health)
Database → Neon PostgreSQL (DATABASE_URL; SQLite is local-only — Render FS is ephemeral)
AI       → Gemini
```

Secrets (`DATABASE_URL`, `GEMINI_API_KEY`, `CORS_ORIGINS`, `AUTH_SECRET_KEY`) are dashboard-only (`sync: false`). Remaining steps: create Neon project → apply Render blueprint → deploy Vercel (`root: frontend`, `VITE_API_BASE_URL` = Render URL) → set secrets → smoke test (`/health` → profile → path → assessment → adaptation → tutor).

---

## Screenshots

> Capture pending — shot list below. Images live in `screenshots/` (`01-landing.png` … `06-before-after.png`) and render here once added. No mockups: every shot from a running build.

| # | File | Must show |
|---|------|-----------|
| 1 | `01-landing.png` | Landing / onboarding, goal input entry |
| 2 | `02-profile.png` | Structured learner profile for a GenAI Engineer goal |
| 3 | `03-gaps.png` | Skill-gap bars (e.g. Python 82%, LLM 42%, Embeddings 28%, RAG 15%) |
| 4 | `04-roadmap.png` | Prerequisite chain `Python → LLM → Embeddings → Vector DB → RAG → Agents` |
| 5 | `05-assessment.png` | Score 8/10 with mastery before 54% → after 72% |
| 6 | `06-before-after.png` | Cleared skills, updated roadmap, tutor answering "Why did my roadmap change?" |

Shot 6 is the money shot — it proves adaptation, not just a chatbot.

---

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

Not building now: Qdrant · full RAG · voice assistant · mobile app · admin dashboard · more careers · web crawling · recommendation ML · microservices · Kubernetes · fancy graph visualization. Priority is the adaptive loop, not infrastructure complexity.

---

## Build history (condensed)

- **Commits 1–2** — FastAPI + SQLite foundation; skill-gap, recommendation, and path engines.
- **Commit 3** — canonical catalog (77 skills, 5 careers, 70 rows, 65 edges) + Gemini profile extraction with 3-layer validation.
- **Commit 4** — resource matcher (8 curated resources, 50/20/20/10 scoring).
- **Commit 5** — roadmap generator, progress model + API, dashboard, notifications, certificate.
- **Phase 5** — assessment engine (20 questions / 6 skills, 30/70 blend, idempotent submit).
- **Phase 6** — adaptive recalculation (`cleared_skills`, inline adaptation on submit).
- **Phase 7 + 8A–8G** — AI tutor backend; React frontend (dashboard, roadmap, skills, assessment, tutor).
- **10R.1–10R.5** — hardening: prerequisite correctness, DB integrity, assessment integrity, JWT auth + ownership, test isolation (83/83 at the time; 93 with demo-session tests now).
- **10R.6** — deployment audit: `render.yaml` + env config verified, no app-code changes. Live deploy verification pending (no secrets in this environment — no mocks substituted).

Full per-phase logs live in git history (`Projectdocs(PR)/`, `StepsDone.md` in earlier commits). Deep dives: [Product](docs/product.md) · [Architecture](docs/architecture.md) · [Deployment](docs/deployment.md) · [Judging guide](docs/judging.md).

---

## License

MIT — see [LICENSE](LICENSE).
