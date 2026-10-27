# PathFinder — Judging & Evaluation Guide

> What to look at, what to ask, and honest scope.

## 30-second version

PathFinder is an adaptive learning system that recalculates the learning path as mastery changes. Personalized → prerequisite-aware → adaptive. Hybrid architecture: deterministic algorithms + curated knowledge graph + LLM (the LLM understands and explains; it never decides gaps, ordering, or mastery).

## Technical highlights

| Area | Implementation |
|------|----------------|
| Frontend | React 18 + Vite 5 + TypeScript (strict), SPA over a typed API client |
| Backend | Express 4 + TypeScript (`server/`), mounted into Vite in dev, served with `dist/` in prod |
| State | In-memory store (`server/store.ts`) seeded from JSON files — no database |
| AI | Google Gemini (`gemini-2.5-flash`), optional; deterministic engines work without a key |
| Authentication | JWT (HS256) + bcrypt; identity derived from the bearer token |
| Skill engine | Deterministic gap engine (`gap × importance`) |
| Prerequisites | Directed graph from `prerequisites.json`; hard/soft, `ready`/`blocked` with `blocked_by` |
| Assessment | Server-side scoring, answers stripped from public payload, no replay of a submitted session |
| Mastery | previous (default 30) + 25 / 15 / 5 by score band, capped at 100 |
| Adaptation | Roadmap recalculation + `cleared_skills` |
| Deployment | Single Node app (Vercel or any Node host) |
| Testing | 18 vitest + supertest API tests, strict typecheck, production build |

## Security story

Registration/login with generic `401` for bad credentials · bcrypt hashing · HS256 bearer tokens · server-derived identity on authenticated routes · assessment answers never sent to the client before submit · `AUTH_SECRET_KEY` env override (a dev fallback exists in `server/store.ts` and must not be relied on in production) · no secrets committed.

Password reset: opaque single-use in-memory tokens, one hour expiry, generic response for known and unknown addresses. In development the response also returns `dev_reset_token` so the flow is testable; production does not return it, and **no email delivery is wired yet**.

## Testing evidence

`npm test` runs the API test suite covering: health, auth (register/login/me, duplicates, wrong password, missing fields), password reset (full flow, non-enumeration, invalid token), path generation (shape, determinism, no negative gaps, learner-scoped), assessments (answer leakage, scoring + mastery update, unknown session, unauthenticated start), progress (dashboard, activity logging), adaptation and profile updates. `npm run typecheck` and `npm run build` are green and both run in CI.

## Milestone history (condensed)

Skill-gap + path engines → curated catalog → resources → roadmap/progress/dashboard/certificate → assessment → adaptation (`cleared_skills`) → AI tutor → React frontend → migration from FastAPI/Vercel+Render to a single Express+Vite process → SEO assets (robots, sitemap, llms.txt, OG image) → branding rename to PathFinder → API smoke test suite + CI test step.

## Known limitations (deliberate V1 scope)

- **In-memory state** — accounts, progress and roadmaps reset on restart.
- **Curated data** — 5 careers, 25 career-skill rows, 13 prerequisite edges, 5 resources, 3 seeded questions.
- **No email delivery** — password reset tokens are only surfaced in dev.
- **Read endpoints that accept a `learner_id`** bypass token ownership (acceptable for a prototype, not for production).
- SPA metadata (canonical/OG per route) is set client-side; no prerendering yet.
- No ML recommendation model, no migrations, no analytics pipeline.

## Out of scope (frozen)

Qdrant · full RAG · voice assistant · mobile app · admin dashboard · web crawling · recommendation ML · microservices · Kubernetes · fancy graph visualization.

## Future direction

Persist state (Postgres + migrations) → real email delivery → prerender public routes → larger catalog → RAG-based knowledge → deeper analytics → recommendation models.

## Judges Q&A (condensed)

**What is it?** Adaptive learning system: custom paths from individual skills, goals, time, and demonstrated mastery — recalculated as the learner progresses.

**What problem?** Generic roadmaps ignore existing skills, prerequisite order, and assessment performance. PathFinder closes that loop.

**Different from ChatGPT roadmaps?** Not an LLM wrapper: deterministic engines decide gaps/order/mastery; the LLM only understands and explains.

**Just rule-based?** For V1, intentionally — explicit scoring keeps adaptation deterministic and explainable; ML can come later.

**Weaknesses?** In-memory state, curated data, no email delivery, no prerender — all listed above, none hidden.

**Prototype or production?** Functional prototype of the adaptive loop; architecture is production-shaped, persistence and delivery are not.

**How do gaps work?** `gap = required − current`; `priority = gap × importance` (critical 1.0 / high 0.85 / medium 0.65 / low 0.40).

**How do prerequisites work?** Directed graph with hard/soft edges; blocked skills list exactly which prerequisites are missing.

**How does the loop work?** Assess → score → mastery update → gaps recalc → path adapts → AI explains. Learn → Assess → Adapt → Repeat.

**Walkthrough?** Profile → Gap → Path → Learn → Test → Adapt → Explain. Full 5–7 min, quick 2–3 min.

**One-liner?** "Continuously recalculates the learning path based on demonstrated mastery."

## Presentation tips

Do: start with the generic-roadmap problem · show the full loop · emphasize adaptation · be honest about V1 scope · show the "why did my roadmap change?" explanation. Don't: call it an AI roadmap generator · hide weaknesses · overpromise · rush the flow.
