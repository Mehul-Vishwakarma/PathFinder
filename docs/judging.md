# PathFinder - Judging & Evaluation Guide

> Single source of truth for evaluators: what to look at, what to ask, and honest scope. Folded in from `Projectdocs(PR)/JUDGES_QA.md` and the `FUTURE_ROADMAP.md` milestone history (originals removed 2026-10-05; full history in git).

## 30-second version

PathFinder is an adaptive learning system that continuously recalculates the learning path based on demonstrated mastery. Personalized → prerequisite-aware → adaptive. Hybrid architecture: deterministic algorithm + knowledge graph + LLM (the LLM understands and explains; it never decides gaps, ordering, or mastery).

## Technical highlights

| Area | Implementation |
|------|----------------|
| Frontend | React 18 + Vite + TypeScript (strict), displays backend results only |
| Backend | Express 4 + TypeScript, single process serving API + SPA |
| Database | None — in-memory `Map` store seeded from `server/data/*.json`; state resets on restart |
| AI | Gemini (`gemini-2.5-flash`) for explanations only, deterministic fallback |
| Authentication | JWT (HS256) + bcrypt, ownership + IDOR checks |
| Skill engine | Deterministic gap engine (`gap × importance`) |
| Prerequisites | Dependency graph + Kahn topological ordering + cycle detection |
| Assessment | Server-controlled scoring, idempotent submit, no answer leak |
| Mastery | `0.3 × previous + 0.7 × quiz`, recorded in `MasteryHistory` |
| Adaptation | Dynamic roadmap recalculation + `cleared_skills` |
| Deployment | Single-port Express serving API + built SPA (live demo on Vercel) |
| Testing | Vitest + Supertest: 33 cases (api 9 · config 11 · contact 5 · pathGenerator 8) |

## Security story (10R.4)

Registration/login with generic `401` (no user-enumeration oracle) · bcrypt hashing · HS256 bearer tokens (7-day default) · server-derived learner identity (token, never client IDs) · ownership checks / IDOR protection (`403`/`404`) · server-controlled assessment bar · fail-closed `AUTH_SECRET_KEY` outside local dev · no secrets committed. Password reset: opaque single-use in-memory tokens (SHA-256 digest only, never raw), one generic response for known and unknown addresses, per-IP rate limits, SMTP delivery only (the raw link is never logged).

## Testing evidence

Vitest + Supertest: 33 cases across 4 suites (api 9 · config 11 · contact 5 · pathGenerator 8) covering auth/config, path generation, API behaviour and the contact endpoint. Run with `npm test`.

## Milestone history (condensed)

Skill-gap + path engines over the current catalog (5 careers, 15 skills, 13 prerequisite edges, 5 resources, 3 assessment questions) → roadmap/progress/dashboard → assessment → adaptation → AI tutor (Gemini explanations with deterministic fallback) → React frontend → hardening → seeded demo account + Hire page with contact endpoint. State is in-memory and resets on restart; there is no database.

## Known limitations (deliberate V1 scope)

Curated catalog (5 careers, 15 skills, 5 resources, 3 assessment questions) · in-memory state that resets on restart (no database yet) · Gemini-dependent AI explanations with deterministic fallback · no full RAG knowledge system · no recommendation ML model.

## Out of scope (frozen)

Qdrant · full RAG · voice assistant · mobile app · admin dashboard · more careers · web crawling · recommendation ML · microservices · Kubernetes · fancy graph visualization.

## Future direction

RAG-based contextual knowledge → larger resource discovery → more career templates → project-based learning → deeper analytics → sophisticated recommendation models. Priority: improve the adaptive loop before adding infrastructure complexity.

## Judges Q&A (condensed from full prep notes)

**What is it?** Adaptive learning system: custom paths from individual skills, goals, time, and demonstrated mastery - recalculated as the learner progresses.

**What problem?** Generic roadmaps ignore existing skills, prerequisite order, and assessment performance. PathFinder closes that loop.

**Different from ChatGPT roadmaps?** Not an LLM wrapper: deterministic engines decide gaps/order/mastery; the LLM only understands and explains. Reliable, predictable, explainable.

**Just rule-based?** For V1, intentionally - explicit scoring keeps adaptation deterministic and explainable; ML can come later.

**Weaknesses?** Curated V1 data (5 careers / 15 skills / 5 resources / 3 questions) · in-memory state resets on restart · explicit scoring, not ML · JWT auth without OAuth. The store is isolated in `server/store.ts`, so persistence can be added without changing routes.

**Prototype or production?** Functional prototype of the adaptive loop; architecture is production-shaped, data needs scaling.

**How do gaps work?** `gap = required − current`; `priority = gap × importance` (critical 1.0 / high 0.85 / medium 0.65 / low 0.40). E.g. RAG 0/75 critical → priority 75.

**How do prerequisites work?** Directed graph (`LLM → Embeddings → Vector DB → Search → Retrieval → RAG`); hard must be learned, soft recommended; blocked skills list what is missing.

**How does the loop work?** Assess (1–10 questions) → score → mastery update → gaps recalc → path adapts → AI explains. Learn → Assess → Adapt → Repeat.

**Demo?** Profile → Gap → Path → Learn → Test → Adapt → Explain. Full 5–7 min, quick 2–3 min (core loop).

**Scale?** Replace the in-memory `Map`s in `server/store.ts` with a durable database; the route and generator code does not need to change. Dynamic catalog and ML ranking can follow.

**One-liner?** "Continuously recalculates the learning path based on demonstrated mastery."

## Presentation tips

Do: start with the generic-roadmap problem · show the full loop · emphasize adaptation as the innovation · be honest about V1 scope · show the "why did my roadmap change?" explanation. Don't: call it an AI roadmap generator · hide weaknesses · overpromise · rush the flow.
