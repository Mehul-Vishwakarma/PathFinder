# PathFinder

## AI-Powered Personalized Learning Path Recommender

[![Live Demo](https://img.shields.io/badge/Live%20Demo-PathFinder-blue?style=for-the-badge)](https://path-finder-zeta-blond.vercel.app/)
[![GitHub](https://img.shields.io/badge/GitHub-Repository-black?style=for-the-badge&logo=github)](https://github.com/mehulvish13/PathFinder)

**[🌐 Live Demo](https://path-finder-zeta-blond.vercel.app/)** · **[💻 GitHub](https://github.com/mehulvish13/PathFinder)** · **[🏗️ Architecture](docs/architecture.md)**

> Turn a career goal into a prerequisite-aware learning path and watch it adapt as mastery changes.

**A learning system that does not just generate a roadmap. It adapts the roadmap as the learner's mastery changes.**

**Live Demo:** [https://path-finder-zeta-blond.vercel.app/](https://path-finder-zeta-blond.vercel.app/)

**Flow:**
Goal → Skill Gap → Prerequisites → Roadmap → Assessment → Mastery → Adaptive Roadmap

> **Goal → Learner Profile → Skill Gap → Prerequisites → Roadmap → Assessment → Mastery → Adaptive Roadmap**

PathFinder combines AI-powered learner understanding with deterministic backend logic to build prerequisite-aware learning paths and continuously adapt them based on assessment results.

**77 Skills** · **65 Prerequisite Edges** · **5 Careers** · **20 Assessment Questions** · **93 Backend Tests**

> **Status:** V1 engineering complete. Local end-to-end flow verified (93 backend tests passing, frontend typecheck and production build green, full adaptive flow verified locally). Frontend live on Vercel, backend live on Render. Full production smoke test pending.

---

## 🚀 Live Demo

Try the deployed PathFinder frontend:

**[https://path-finder-zeta-blond.vercel.app/](https://path-finder-zeta-blond.vercel.app/)**

**Deployment status:** Frontend deployed on Vercel (`VITE_API_BASE_URL` points to the Render backend). Backend live on Render. Full production smoke test (demo → profile → path → assessment → adaptation → tutor against the deployed stack) is the final verification step.

### Recommended Demo Flow

1. Open the landing page
2. Click **Try Demo**
3. Create or enter a learner profile
4. Select a career goal
5. Generate the personalized learning path
6. Review skill gaps and prerequisites
7. Take the assessment
8. Observe mastery changes
9. Regenerate or inspect the updated roadmap
10. Ask the AI Tutor why the roadmap changed

---

## What is PathFinder?

Most learning platforms generate a learning path once.

PathFinder maintains a learner state and recalculates the learning path as that state changes.

The system takes a career goal, understands the learner's current state, identifies missing skills, resolves prerequisite dependencies, generates a learning path, evaluates mastery through assessments, and adapts the roadmap when the learner demonstrates progress.

```text
Career Goal
     ↓
Learner Profile
     ↓
Skill Gap Analysis
     ↓
Prerequisite Resolution
     ↓
Learning Path
     ↓
Assessment
     ↓
Mastery Update
     ↓
Adaptive Roadmap
     ↓
AI Explanation
```

The goal is not simply to recommend courses. The goal is to maintain a useful, explainable learning path as the learner changes.

---

## Why PathFinder is Different

### Generic recommendation approach

```text
Career Goal
     ↓
AI
     ↓
Course Recommendations
```

### PathFinder

```text
Career Goal
     ↓
Learner State
     ↓
Skill Gap
     ↓
Prerequisites
     ↓
Priority
     ↓
Learning Path
     ↓
Assessment
     ↓
Mastery
     ↓
Adaptation
```

PathFinder answers five questions:

1. Where does the learner want to go?
2. What does the learner already know?
3. What skills are missing?
4. What must be learned first?
5. How should the path change after the learner demonstrates mastery?

**The roadmap is not a one-time output. It is a continuously updated representation of the learner's current state.**

---

## Key Features

### 🎯 Personalized Path Generation

Converts a career goal and learner state into a structured learning path based on skill requirements, mastery, importance, and prerequisites.

### 🧠 AI Profile Understanding

Gemini extracts structured learner information from natural-language goals and maps it to the canonical skill and career catalog.

Profile extraction uses three layers of validation:

```text
Natural Language
      ↓
Gemini Extraction
      ↓
Filtering
      ↓
Pydantic Validation
      ↓
Canonical IDs
```

### 📊 Skill Gap Analysis

Calculates the difference between required mastery and current mastery, then ranks gaps using skill importance.

```text
gap = required_mastery - current_mastery

priority = gap × importance
```

Importance weights:

```text
Critical → 1.00
High     → 0.85
Medium   → 0.65
Low      → 0.40
```

### 🔗 Prerequisite-Aware Learning

Skills are represented as a directed prerequisite graph.

A skill is marked:

* `ready` when its prerequisites meet the required mastery
* `blocked` when required prerequisites are not yet satisfied

The prerequisite engine uses Kahn topological ordering and explicit cycle detection.

### 📝 Assessment-Based Mastery

Assessment attempts are persisted and mastery is updated using the assessment result and previous mastery.

```text
new_mastery =
round(0.3 × previous_mastery + 0.7 × assessment_percentage, 2)
```

### 🔄 Adaptive Roadmap

After an assessment changes mastery:

```text
Assessment
    ↓
Mastery Update
    ↓
Skill Gap Recalculation
    ↓
Prerequisite Re-evaluation
    ↓
Recommendation Recalculation
    ↓
Roadmap Update
```

The updated roadmap can report `cleared_skills` and the frontend refreshes the learner state after submission.

### 💬 AI Tutor

The tutor uses the current deterministic learner context to explain roadmap decisions, including questions such as:

> "Why did my roadmap change?"

The AI is not allowed to become the source of truth for roadmap decisions.

---

## Adaptive Learning Loop

This is the core product behavior.

```text
             BEFORE                 ASSESSMENT                 AFTER

       LLM Fundamentals                 ↓                LLM Fundamentals ✓
               ↓                 Mastery changes                  ↓
          Embeddings             54% → 72%                    Embeddings ✓
               ↓                                                   ↓
              RAG                                              RAG →
```

`POST /api/assessment/submit` accepts optional `target_career` and `hours_per_week` values and returns updated adaptation information inline.

`POST /api/adaptation/recalculate` can independently regenerate:

* skill gaps
* recommendations
* learning path
* roadmap
* cleared skills

The frontend refetches the learner state after assessment submission, so mastery and roadmap changes appear without a manual reload.

The tutor can then explain the change using the learner's actual current state.

---

## What AI Does vs What the Backend Does

The LLM is **not the source of truth for learning decisions**.

This separation is a core engineering design choice. It makes the system more predictable, testable, and explainable than a simple prompt → roadmap architecture.

### Gemini handles

* Natural-language goal understanding
* Learner profile extraction
* Profile validation support
* Explanations
* AI tutor responses
* Contextual feedback

Relevant endpoints:

```text
POST /api/profile/extract
POST /api/ai/explain
POST /api/ai/tutor
```

Profile extraction uses three-layer validation:

```text
Prompt
  ↓
Filter
  ↓
Pydantic
  ↓
Canonical IDs
```

### Deterministic backend handles

* Skill-gap calculation
* Skill priority ranking
* Prerequisite resolution
* Mastery thresholds
* Recommendation ranking
* Roadmap ordering
* Progress tracking
* Assessment scoring
* Mastery calculation
* Adaptive recalculation
* Cleared-skill detection

Every AI response is built from deterministic backend context through `ai_context.py`.

**AI is Gemini-only in the current implementation. No Groq provider exists in the codebase.**

---

## Prerequisite-Aware Learning

PathFinder represents the skill catalog as a directed graph containing **65 prerequisite edges across 77 skills**.

Edges are typed as:

```text
hard
soft
```

A simplified learning dependency chain:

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

For example:

```text
RAG Fundamentals
    ├── Retrieval       [hard]
    └── LLM Fundamentals [hard]

Vector Databases
    └── Embeddings       [hard]
```

A learner requesting RAG with insufficient embeddings mastery can therefore be told to build the required foundation first.

The prerequisite engine:

* checks mastery-aware readiness
* identifies unresolved prerequisites
* orders skills using Kahn's algorithm
* detects prerequisite cycles
* raises an explicit error instead of producing an invalid order

---

## Assessment and Mastery

### Question Bank

The current assessment catalog contains:

* **20 questions**
* **6 skills**

Covered skills:

```text
python
embeddings
llm_fundamentals
prompt_engineering
vector_databases
rag_fundamentals
```

### Assessment Lifecycle

```text
Start Assessment
      ↓
Server Resolves Required Mastery
      ↓
Question Delivery
      ↓
Answer Submission
      ↓
Score Calculation
      ↓
Previous → New Mastery
      ↓
Mastery History
      ↓
Adaptive Recalculation
```

### Assessment Integrity

The implementation includes:

* Server-controlled required mastery
* Correct answers hidden before submission
* Persisted assessment attempts
* Previous and new mastery tracking
* Gap before and after tracking
* Idempotent duplicate submissions
* No double-counting of mastery history

The exact mastery formula is:

```text
new_mastery =
round(
    0.3 × previous_mastery +
    0.7 × assessment_percentage,
    2
)
```

Every scoring event creates a `MasteryHistory` entry with `source=quiz`.

---

## System Architecture

```text
                         PATHFINDER
                             │
                             ▼
                    ┌─────────────────┐
                    │   React + Vite  │
                    │    Frontend     │
                    └────────┬────────┘
                             │
                          REST API
                             │
                             ▼
                    ┌─────────────────┐
                    │     FastAPI     │
                    │     Backend     │
                    └────────┬────────┘
                             │
            ┌────────────────┼────────────────┐
            ▼                ▼                ▼
     ┌─────────────┐  ┌──────────────┐  ┌─────────────┐
     │ Skill Engine│  │ Learning     │  │ AI Service  │
     │             │  │ Engine       │  │             │
     ├─────────────┤  ├──────────────┤  ├─────────────┤
     │ Skill Gaps  │  │ Prerequisites│  │ Gemini      │
     │ Priority    │  │ Roadmap      │  │ Tutor       │
     │ Readiness   │  │ Progress     │  │ Explain     │
     └─────────────┘  │ Assessment   │  └─────────────┘
                      └──────┬───────┘
                             │
                             ▼
                    ┌─────────────────┐
                    │ Adaptive Engine │
                    └────────┬────────┘
                             │
                             ▼
                    ┌─────────────────┐
                    │ PostgreSQL/Neon │
                    │ Progress        │
                    │ Mastery History │
                    └─────────────────┘
```

### AI Authority Flow

AI understands and explains.

The backend decides.

```text
                    Gemini
                       │
              Understand / Explain
                       │
                       ▼
                Backend Engine
                       │
          ┌────────────┼────────────┐
          ▼            ▼            ▼
        Gap      Prerequisite     Mastery
          │            │            │
          └────────────┼────────────┘
                       ▼
                 Learning Path
                       │
                       ▼
                Adaptive Roadmap
```

---

## Deployment Architecture

The intended production architecture is:

```text
User
  │
  ▼
Vercel
React SPA
  │
  ▼
Render
FastAPI Backend
  │
  ├──────────────► Neon PostgreSQL
  │
  └──────────────► Gemini
```

### Current deployment status

The deployment configuration is present in the repository:

* `frontend/vercel.json`
* `render.yaml`
* PostgreSQL support through `DATABASE_URL`
* production CORS configuration
* environment-based authentication secret handling

**Production deployment has not yet been verified.**

The current verified environment is the local application stack.

---

## By the Numbers

| Metric                        |  Value |
| ----------------------------- | -----: |
| Skills                        | **77** |
| Careers                       |  **5** |
| Career-skill requirement rows | **70** |
| Prerequisite edges            | **65** |
| Curated resources             |  **8** |
| Assessment questions          | **20** |
| Assessment-covered skills     |  **6** |
| Backend tests                 | **93** |

### Career coverage

| Career            | Required Skills |
| ----------------- | --------------: |
| GenAI Engineer    |          **26** |
| Data Scientist    |          **12** |
| ML Engineer       |          **11** |
| Backend Developer |          **11** |
| AI Engineer       |          **10** |

The GenAI Engineer path is the flagship demonstration path.

---

## Career and Skill System

The canonical catalog is stored under `backend/data/`.

| Artifact             | Source                |  Count |
| -------------------- | --------------------- | -----: |
| Skills               | `skills_catalog.json` | **77** |
| Careers              | `careers.json`        |  **5** |
| Career requirements  | `career_skills.json`  | **70** |
| Prerequisites        | `prerequisites.json`  | **65** |
| Resources            | `resources.json`      |  **8** |
| Assessment questions | `assessments.json`    | **20** |

Assessment coverage:

| Skill                | Questions |
| -------------------- | --------: |
| `python`             |         4 |
| `embeddings`         |         4 |
| `llm_fundamentals`   |         3 |
| `prompt_engineering` |         3 |
| `vector_databases`   |         3 |
| `rag_fundamentals`   |         3 |

JSON files can be validated from `backend/` with:

```bash
python -m json.tool data/<file>.json
```

No output indicates valid JSON.

---

## Frontend

PathFinder uses a React + Vite + TypeScript single-page application.

The frontend **only displays backend-derived results**.

It does not independently calculate:

* skill gaps
* priorities
* prerequisites
* mastery
* roadmaps

### Application Screens

| Screen         | Route         | Purpose                                                       |
| -------------- | ------------- | ------------------------------------------------------------- |
| Landing        | `/`           | Product introduction and Try Demo entry                       |
| Login          | `/login`      | Registration and authentication                               |
| Dashboard      | `/dashboard`  | Summary, current focus, gaps, roadmap preview and next action |
| Learning Path  | `/roadmap`    | Career overview, phased roadmap, mastery and prerequisites    |
| Skill Analysis | `/skills`     | Skill gaps, filtering, details and mastery history            |
| Assessment     | `/assessment` | Skill selection, quiz and mastery result                      |
| AI Assistant   | `/tutor`      | Context-aware AI tutor                                        |
| Public Demo    | `/demo`       | Isolated Try Demo flow                                        |

### Learner Flow

```text
Login / Try Demo
      ↓
Create Profile
      ↓
Natural-Language Profile Extraction
      ↓
Generate Path
      ↓
Dashboard / Skills / Roadmap
      ↓
Assessment
      ↓
Mastery Update
      ↓
Adaptive Roadmap
      ↓
AI Tutor Explanation
```

Skill context is preserved across:

```text
/skills
/assessment
/roadmap
/tutor
```

Public visitors can enter through `/demo`, which creates an isolated demo learner and runs through the same real application UI.

---

## API Overview

Interactive API documentation is available locally at:

```text
http://127.0.0.1:8000/docs
```

### Health

```text
GET /
GET /health
```

### Authentication

```text
POST /api/auth/register
POST /api/auth/login
GET  /api/auth/me
POST /api/auth/forgot-password
GET  /api/auth/reset-password      (read-only link check, ?token=...)
POST /api/auth/reset-password
```

### Profile

```text
POST /api/profile/create
GET  /api/profile/{learner_id}
POST /api/profile/extract
```

### Path

```text
POST /api/path/generate
```

### Progress

```text
POST /api/progress/activity
POST /api/progress/complete
GET  /api/progress/{learner_id}
GET  /api/progress/{learner_id}/skills
GET  /api/progress/dashboard/{learner_id}
GET  /api/progress/notifications/{learner_id}
GET  /api/progress/certificate/{learner_id}
```

### Assessment

```text
POST /api/assessment/start
POST /api/assessment/submit
GET  /api/assessment/{assessment_id}
GET  /api/assessment/{assessment_id}/result
```

### Adaptation

```text
POST /api/adaptation/recalculate
```

### AI

```text
POST /api/ai/explain
POST /api/ai/tutor
```

### Demo

```text
POST /api/demo/session
GET  /api/demo/state
```

### Demo Session Design

`POST /api/demo/session` creates an isolated demo learner as a real learner row and returns a normal bearer session through the existing JWT and authorization system.

The demo system does not use:

* a shared demo account
* hardcoded demo credentials
* reusable login passwords

Demo learners have no email/password credentials and therefore cannot authenticate through the normal login endpoint.

Each demo session creates a fresh learner.

Ownership checks remain active across demo sessions.

---

## Security

Authentication and authorization were added during the hardening phases and are enforced by the application.

```text
Authentication
│
├── Registration / Login
│   └── Generic 401 responses to reduce user enumeration
│
├── JWT
│   └── HS256 bearer tokens
│
├── Token expiry
│   └── 24 hours by default
│
├── Password security
│   └── bcrypt hashing
│
├── Password reset
│   └── Opaque single-use tokens (SHA-256 digest only), SMTP delivery (never logged)
│
├── Learner identity
│   └── Derived from authenticated token
│
├── Ownership checks
│   └── IDOR protection
│
├── Assessment integrity
│   └── Required mastery controlled server-side
│
└── Secret handling
    └── Fail-closed outside local development
```

The backend derives learner identity from the authenticated token rather than trusting client-supplied learner IDs for protected operations.

Ownership checks return appropriate `403` or `404` responses without exposing unauthorized resource existence.

Outside local development, missing `AUTH_SECRET_KEY` causes startup failure rather than silently creating an ephemeral secret.

No API keys, JWT secrets, or database credentials are committed.

---

## Tech Stack

| Layer               | Technology                                                                     |
| ------------------- | ------------------------------------------------------------------------------ |
| Frontend            | React 18, Vite 5, TypeScript strict, React Router 6, native `fetch`, plain CSS |
| Backend             | Python 3.11+, FastAPI, Pydantic v2, SQLAlchemy 2.0                             |
| Database            | SQLite locally, PostgreSQL via Neon in production                              |
| AI                  | Google Gemini via `google-genai`                                               |
| Authentication      | PyJWT HS256, bcrypt                                                            |
| Frontend Deployment | Vercel                                                                         |
| Backend Deployment  | Render                                                                         |
| Production Database | Neon PostgreSQL                                                                |
| Testing             | pytest, TypeScript typecheck, Vite production build                            |

Render currently pins Python `3.13.0` through the deployment configuration.

---

## Engineering Highlights

PathFinder was designed as a software system with AI capabilities rather than an LLM-only prototype.

Key engineering decisions include:

* Separation of AI interpretation from deterministic learning logic
* Canonical skill and career identifiers
* Prerequisite-aware roadmap generation
* Mastery-aware readiness calculation
* Kahn topological ordering
* Explicit prerequisite cycle detection
* Server-controlled assessment requirements
* Idempotent assessment submission
* Persisted mastery history
* JWT authentication
* bcrypt password hashing
* Password reset with opaque single-use tokens (no enumeration oracle)
* Learner ownership and IDOR protection
* Environment-aware SQLite/PostgreSQL configuration
* Centralized frontend API client
* Pydantic request/response validation
* Backend regression testing
* Production frontend build verification

---

## Project Structure

```text
backend/
├── app/
│   ├── main.py
│   │   # FastAPI app, CORS and router wiring
│   │
│   ├── data_loader.py
│   │   # Canonical catalog loader
│   │
│   ├── api/routes/
│   │   # Auth, profile, path, progress, assessment,
│   │   # adaptation, AI tutor and demo routes
│   │
│   ├── models/
│   │   # Learner, skill, learner_skill, career,
│   │   # career_skill, prerequisite, activity,
│   │   # progress, mastery_history and assessment
│   │
│   ├── schemas/
│   │   # Profile, resource, roadmap, progress,
│   │   # assessment, adaptation and auth schemas
│   │
│   ├── services/
│   │   ├── prerequisites.py
│   │   │   # Readiness, Kahn ordering and cycle detection
│   │   │
│   │   ├── skills/
│   │   │   # Skill gap engine
│   │   │
│   │   ├── recommendation/
│   │   │   # Ranking engine
│   │   │
│   │   ├── path/
│   │   │   # Learning path generator
│   │   │
│   │   ├── resources/
│   │   │   # Resource matcher
│   │   │
│   │   ├── roadmap/
│   │   │   # Phases and milestone generation
│   │   │
│   │   ├── assessment/
│   │   │   # Question bank and scoring
│   │   │
│   │   ├── adaptation/
│   │   │   # Adaptive recalculation
│   │   │
│   │   └── ai/
│   │       # Gemini service and AI context
│   │
│   └── db/
│       └── database.py
│           # SQLite/PostgreSQL configuration
│
├── data/
│   ├── skills_catalog.json
│   ├── careers.json
│   ├── career_skills.json
│   ├── prerequisites.json
│   ├── resources.json
│   └── assessments.json
│
├── tests/
│   # 93 pytest tests
│
├── docs/
│   # Product, architecture, deployment and judging documentation
│
├── requirements.txt
└── .env.example

frontend/
├── src/
│   ├── app/
│   │   # App, routes and learner context
│   ├── pages/
│   │   # Login, Dashboard, Roadmap, Skills,
│   │   # Assessment and Tutor
│   ├── components/
│   │   # Dashboard, roadmap, skills, assessment,
│   │   # tutor, layout and common components
│   ├── services/
│   │   └── api.ts
│   │       # Centralized API client and ApiError
│   └── types/
│       └── api.ts
│           # Frontend API types
│
├── vercel.json
├── package.json
└── .env.example

docs/
├── product.md
├── architecture.md
├── deployment.md
└── judging.md

screenshots/
# 6-shot capture set

render.yaml
# Render backend deployment blueprint
```

---

## Demo Script

### Full demonstration: 5–7 minutes

1. Enter career goal:
   `"I want to become a GenAI Engineer"`
2. Show AI profile extraction
3. Show skill gaps
4. Show blocked and ready prerequisites
5. Generate the roadmap
6. Open a roadmap milestone
7. Start an assessment
8. Submit the assessment
9. Show mastery change
10. Show the updated roadmap
11. Ask the AI tutor:
    `"Why did my roadmap change?"`

### Quick demonstration: 2–3 minutes

Focus on:

```text
Goal
 ↓
Skill Gap
 ↓
Roadmap
 ↓
Assessment
 ↓
Mastery Change
 ↓
Updated Roadmap
 ↓
AI Explanation
```

The final adaptive change is the most important part of the demonstration.

---

## Quickstart

### Prerequisites

* Python 3.11+
* Node.js
* npm

A Gemini API key is required for:

```text
/profile/extract
/ai/explain
/ai/tutor
```

The deterministic learning engines can run without a Gemini key.

---

### Backend

```bash
cd backend

python -m venv venv

# Windows
venv\Scripts\activate

# macOS/Linux
# source venv/bin/activate

pip install -r requirements.txt

# Windows
copy .env.example .env

# macOS/Linux
# cp .env.example .env

# Set environment values in .env.
# Never commit .env.

uvicorn app.main:app --reload
```

Backend:

```text
http://127.0.0.1:8000
```

API documentation:

```text
http://127.0.0.1:8000/docs
```

---

### Frontend

```bash
cd frontend

npm install

# Windows
copy .env.example .env

# macOS/Linux
# cp .env.example .env

npm run dev
```

The local frontend runs at:

```text
http://localhost:5173
```

The default local API base URL is:

```text
VITE_API_BASE_URL=http://127.0.0.1:8000
```

---

## Quick API Test

Path generation can be tested locally without authentication.

```bash
curl -X POST http://127.0.0.1:8000/api/path/generate \
  -H "Content-Type: application/json" \
  -d "{\"current_skills\":{\"python\":80},\"career_requirements\":[{\"skill_id\":\"python\",\"required_mastery\":70,\"importance\":\"high\"},{\"skill_id\":\"rag_fundamentals\",\"required_mastery\":75,\"importance\":\"critical\"}],\"prerequisites\":[{\"skill_id\":\"rag_fundamentals\",\"prerequisite_skill_id\":\"llm_fundamentals\",\"type\":\"hard\"}]}"
```

The response contains information such as:

```json
{
  "skill_gaps": [
    {
      "skill_id": "rag_fundamentals",
      "gap": 75
    }
  ],
  "recommendations": [
    {
      "skill_id": "rag_fundamentals",
      "readiness": "blocked",
      "blocked_by": [
        "llm_fundamentals"
      ]
    }
  ]
}
```

---

## Environment Variables

Only variable names belong in `.env.example` files. Never commit actual values.

### Backend

| Variable                    | Required                  | Purpose                                   |
| --------------------------- | ------------------------- | ----------------------------------------- |
| `DATABASE_URL`              | Production                | PostgreSQL / Neon connection string       |
| `GEMINI_API_KEY`            | AI features               | Gemini extraction, tutor and explanations |
| `AUTH_SECRET_KEY`           | Outside local development | JWT HS256 secret                          |
| `APP_ENV`                   | Optional                  | `development` for local development       |
| `AUTH_TOKEN_EXPIRY_MINUTES` | Optional                  | Token lifetime, default `1440`            |
| `CORS_ORIGINS`              | Production                | Allowed deployed frontend origin          |

### Frontend

| Variable            | Required         | Purpose         |
| ------------------- | ---------------- | --------------- |
| `VITE_API_BASE_URL` | Optional locally | Backend API URL |

Local default:

```text
VITE_API_BASE_URL=http://127.0.0.1:8000
```

Production should point to the deployed Render backend.

---

## Testing Evidence

### Backend

```bash
cd backend
python -m pytest -q
```

Current local result:

```text
93 passing
```

Breakdown:

```text
83 V1 tests
10 demo-session tests
```

Coverage includes:

```text
✓ Authentication
  register / login / me
  generic 401 behavior

✓ Authorization
  ownership checks
  IDOR protection
  403 / 404 behavior

✓ Prerequisites
  ordering
  readiness
  cycle detection

✓ Assessment integrity
  answer handling
  correct-answer protection
  server-controlled mastery bar
  idempotent replay

✓ Database integrity
  foreign keys
  persistence
  learner isolation

✓ Adaptation
  strong-performance direction
  weak-performance direction

✓ Integration / regression

✓ Demo sessions
  isolated learner
  JWT authorization
  no credentials
  seeded state
```

### Frontend

```bash
cd frontend

npm run typecheck
npm run build
```

Verified:

```text
✓ TypeScript strict typecheck
✓ Vite production build
```

---

## Deployment

The repository contains deployment configuration for:

```text
Frontend → Vercel
Backend  → Render
Database → Neon PostgreSQL
AI       → Gemini
```

### Backend

Render configuration:

```text
render.yaml
```

The backend health endpoint is:

```text
/health
```

### Database

Production uses PostgreSQL through:

```text
DATABASE_URL
```

SQLite is intended for local development.

Render's filesystem is ephemeral, so production persistence requires PostgreSQL/Neon.

### Frontend

The Vercel configuration is located at:

```text
frontend/vercel.json
```

The frontend should be deployed with:

```text
Root: frontend
VITE_API_BASE_URL=<Render backend URL>
```

### Production secrets

These values should be configured through the deployment dashboards:

```text
DATABASE_URL
GEMINI_API_KEY
CORS_ORIGINS
AUTH_SECRET_KEY
```

They are not committed to the repository.

### Current Deployment Status

| Component   | Platform        | Status                                              |
| ----------- | --------------- | --------------------------------------------------- |
| Frontend    | Vercel          | ✅ Deployed ([live demo](https://path-finder-zeta-blond.vercel.app/)) |
| Backend API | Render          | ✅ Live (`/health` verified)                         |
| Database    | Neon PostgreSQL | ⏳ Confirming via production smoke test              |
| AI Service  | Google Gemini   | ✅ Integrated                                        |

Frontend: [https://path-finder-zeta-blond.vercel.app/](https://path-finder-zeta-blond.vercel.app/)
Backend: `https://pathfinder-xu9u.onrender.com` (`VITE_API_BASE_URL` in the deployed frontend points here).

Note: the Render backend runs on the free tier, which sleeps after idle — the first request can take 30–60s to wake the service. The demo flow uses a 90s timeout to handle this.

The remaining production verification sequence is:

```text
/health
   ↓
Profile
   ↓
Path Generation
   ↓
Roadmap
   ↓
Assessment
   ↓
Mastery Update
   ↓
Adaptive Recalculation
   ↓
AI Tutor
```

Until that test passes, the project does not claim full production verification. Frontend and backend are both live; the end-to-end production flow test is the final step.

---

## Screenshots

Screenshots should be captured from the running application.

**No mockups.**

The intended six-shot set is:

| # | File                  | What it should show                                    |
| - | --------------------- | ------------------------------------------------------ |
| 1 | `01-landing.png`      | Landing page and goal input                            |
| 2 | `02-profile.png`      | Structured learner profile for a GenAI Engineer goal   |
| 3 | `03-gaps.png`         | Skill-gap analysis                                     |
| 4 | `04-roadmap.png`      | Prerequisite-aware learning roadmap                    |
| 5 | `05-assessment.png`   | Assessment and mastery result                          |
| 6 | `06-before-after.png` | Changed mastery, updated roadmap and tutor explanation |

### The hero screenshot

Shot 6 should be the most important visual.

It should demonstrate:

```text
BEFORE
   ↓
Assessment
   ↓
Mastery changes
   ↓
AFTER
   ↓
Roadmap changes
   ↓
AI explains why
```

This demonstrates the adaptive behavior that differentiates PathFinder from a static roadmap generator.

---

## Known Limitations

These are deliberate V1 scope decisions rather than missing core functionality.

* Curated resource catalog with 8 resources
* No dynamic web resource discovery
* 77 skills across 5 careers
* Gemini dependency for AI-specific features
* No full RAG knowledge system yet
* AI currently prompts over deterministic backend context
* Prototype-oriented analytics
* No advanced recommendation ML model
* Managed/free-tier deployment
* Render filesystem is ephemeral, requiring Neon for production persistence
* No Alembic migrations yet
* V1 currently uses `create_all`; future schema evolution should move to migrations

---

## Out of Scope for V1

The current development scope is intentionally frozen around the adaptive learning loop.

Not currently being built:

```text
Qdrant
Full RAG knowledge system
Voice assistant
Mobile application
Admin dashboard
Additional career catalogs
Web crawling
Recommendation ML model
Microservices
Kubernetes
Complex graph visualization
```

The priority is:

> **Make the adaptive learning loop reliable before adding infrastructure complexity.**

---

## Build History

### Commits 1–2

FastAPI + SQLite foundation with:

* skill-gap engine
* recommendation engine
* learning path engine

### Commit 3

Canonical catalog and Gemini profile extraction:

* 77 skills
* 5 careers
* 70 career-skill requirement rows
* 65 prerequisite edges
* three-layer profile validation

### Commit 4

Resource matcher:

* 8 curated resources
* 50/20/20/10 scoring

### Commit 5

Roadmap and progress system:

* roadmap generator
* progress model
* progress API
* dashboard
* notifications
* certificate

### Phase 5

Assessment system:

* 20 questions
* 6 skills
* 30/70 mastery blend
* idempotent submission

### Phase 6

Adaptive recalculation:

* `cleared_skills`
* inline adaptation after assessment
* roadmap regeneration

### Phase 7 + 8A–8G

AI tutor and React frontend:

* dashboard
* roadmap
* skills
* assessment
* tutor
* application layout

### 10R.1–10R.5

Hardening:

* prerequisite correctness
* database integrity
* assessment integrity
* JWT authentication
* ownership protection
* test isolation

The test suite reached:

```text
83 / 83
```

before the additional demo-session tests brought the current total to:

```text
93 / 93
```

### 10R.6

Deployment audit:

* `render.yaml`
* environment configuration
* production database configuration
* deployment readiness review
* no application-code changes

Frontend and backend are now both deployed (Vercel + Render). Full production flow verification is the remaining step.

---

## Documentation

Additional project documentation:

```text
docs/product.md
docs/architecture.md
docs/deployment.md
docs/judging.md
```

These contain deeper product, architecture, deployment and evaluation information.

---

## License

MIT License. See `LICENSE`.
