# PathFinder - Judging & Evaluation Guide

> Single source of truth for evaluators: what to look at, what to ask, and honest scope. Folded in from `Projectdocs(PR)/JUDGES_QA.md` and the `FUTURE_ROADMAP.md` milestone history (originals removed 2026-10-05; full history in git).

## 30-second version

PathFinder is an adaptive learning system that continuously recalculates the learning path based on demonstrated mastery. Personalized → prerequisite-aware → adaptive. Hybrid architecture: deterministic algorithm + knowledge graph + LLM (the LLM understands and explains; it never decides gaps, ordering, or mastery).

## Technical highlights

| Area | Implementation |
|------|----------------|
| Frontend | React 18 + Vite 5 + TypeScript (strict), displays backend results only |
| Backend | FastAPI + Pydantic v2 + SQLAlchemy 2.0 |
| Database | PostgreSQL / Neon (prod) · SQLite (local) |
| AI | Gemini only (no Groq provider in code) |
| Authentication | JWT (HS256) + bcrypt, ownership + IDOR checks |
| Skill engine | Deterministic gap engine (`gap × importance`) |
| Prerequisites | Dependency graph + Kahn topological ordering + cycle detection |
| Assessment | Server-controlled scoring, idempotent submit, no answer leak |
| Mastery | `0.3 × previous + 0.7 × quiz`, recorded in `MasteryHistory` |
| Adaptation | Dynamic roadmap recalculation + `cleared_skills` |
| Deployment | Vercel + Render + Neon |
| Testing | pytest (83) + frontend typecheck/build |

## Security story (10R.4)

Registration/login with generic `401` (no user-enumeration oracle) · bcrypt hashing · HS256 bearer tokens (24h default) · server-derived learner identity (token, never client IDs) · ownership checks / IDOR protection (`403`/`404`) · server-controlled assessment bar · fail-closed `AUTH_SECRET_KEY` outside local dev · no secrets committed. Password reset: opaque single-use DB-backed tokens (SHA-256 digest only, never raw), one generic response for known and unknown addresses, per-IP rate limits, SMTP delivery only (the raw link is never logged).

## Testing evidence

Backend pytest: 116 passing - auth · authorization/IDOR · password reset (15) · prerequisites (ordering, readiness, cycles) · assessment integrity · database integrity (FK, persistence, isolation) · adaptation (strong + weak directions) · integration/regression. Frontend: strict typecheck + production build green.

## Milestone history (condensed)

Skill-gap + path engines → canonical catalog (77 skills) + Gemini extraction → resources (50/20/20/10) → roadmap/progress/dashboard/certificate → assessment (30/70 blend) → adaptation (`cleared_skills`) → AI tutor → React frontend → hardening 10R.1–10R.5 (prereqs, persistence, assessment integrity, auth, test isolation) → 10R.6 deployment audit (config only, no app changes) → password reset (opaque single-use tokens, SMTP delivery only, never logged, enumeration-safe). Live deploy verification is the remaining step (blocked on secrets, no mocks substituted).

## Known limitations (deliberate V1 scope)

Curated catalog (77 skills, 5 careers, 8 resources, 20 questions) · Gemini-dependent AI features · no full RAG knowledge system · prototype analytics · no recommendation ML model · no Alembic migrations yet · free-tier managed infra.

## Out of scope (frozen)

Qdrant · full RAG · voice assistant · mobile app · admin dashboard · more careers · web crawling · recommendation ML · microservices · Kubernetes · fancy graph visualization.

## Future direction

RAG-based contextual knowledge → larger resource discovery → more career templates → project-based learning → deeper analytics → sophisticated recommendation models. Priority: improve the adaptive loop before adding infrastructure complexity.

## Judges Q&A (condensed from full prep notes)

**What is it?** Adaptive learning system: custom paths from individual skills, goals, time, and demonstrated mastery - recalculated as the learner progresses.

**What problem?** Generic roadmaps ignore existing skills, prerequisite order, and assessment performance. PathFinder closes that loop.

**Different from ChatGPT roadmaps?** Not an LLM wrapper: deterministic engines decide gaps/order/mastery; the LLM only understands and explains. Reliable, predictable, explainable.

**Just rule-based?** For V1, intentionally - explicit scoring keeps adaptation deterministic and explainable; ML can come later.

**Weaknesses?** Curated V1 data (77/5/8/20) · explicit scoring, not ML · JWT auth without OAuth/reset · prototype analytics. Architecture is designed to scale past each.

**Prototype or production?** Functional prototype of the adaptive loop; architecture is production-shaped, data needs scaling.

**How do gaps work?** `gap = required − current`; `priority = gap × importance` (critical 1.0 / high 0.85 / medium 0.65 / low 0.40). E.g. RAG 0/75 critical → priority 75.

**How do prerequisites work?** Directed graph (`LLM → Embeddings → Vector DB → Search → Retrieval → RAG`); hard must be learned, soft recommended; blocked skills list what is missing.

**How does the loop work?** Assess (1–10 questions) → score → mastery update → gaps recalc → path adapts → AI explains. Learn → Assess → Adapt → Repeat.

**Demo?** Profile → Gap → Path → Learn → Test → Adapt → Explain. Full 5–7 min, quick 2–3 min (core loop).

**Scale?** Env-aware DB (Neon), stateless JWT, static frontend, dynamic catalog later, ML on population data later.

**One-liner?** "Continuously recalculates the learning path based on demonstrated mastery."

## Presentation tips

Do: start with the generic-roadmap problem · show the full loop · emphasize adaptation as the innovation · be honest about V1 scope · show the "why did my roadmap change?" explanation. Don't: call it an AI roadmap generator · hide weaknesses · overpromise · rush the flow.
