# PathFinder — Architecture

> Single source of truth for system design. Gemini interprets and explains; the Express backend owns every learning-state decision deterministically.

## Stack

- **Frontend:** React 18 + Vite + TypeScript SPA (`src/`), React Router, Tailwind CSS.
- **Backend:** Express + TypeScript (`server/`), served in-process. In dev, `vite.config.ts` mounts the Express app as middleware so the SPA and API share one port. In production, `server.ts` serves `dist/` plus the same API.
- **State:** in-memory store (`server/store.ts`) seeded from JSON files. No external database.
- **AI:** Google Gemini (`@google/genai`, `gemini-2.5-flash`) via `server/geminiTutor.ts`, optional — deterministic engines work without a key.

## What AI does vs what the backend does

**Gemini handles:** goal extraction refinement (`POST /api/profile/extract`), explanations (`POST /api/ai/explain`), tutor responses (`POST /api/ai/tutor`).

**Deterministic backend handles:**
- skill-gap calculation — `server/pathGenerator.ts`
- prerequisite-aware roadmap ordering — `server/pathGenerator.ts`
- assessment scoring and mastery blending — `server/routes/assessment.ts`
- progress tracking, certificates, notifications — `server/routes/progress.ts`
- adaptation/recalculation — `server/routes/adaptation.ts`

AI output never replaces backend scoring. If `GEMINI_API_KEY` is missing, AI routes fail gracefully while the rest of the app keeps working.

## System diagram

```text
        React SPA (src/)
              │  fetch /api/*
              ▼
        Express (server/)
    ┌─────────┼──────────┬──────────┐
    ▼         ▼          ▼          ▼
  Auth     Path Gen   Assessment  Progress
    │         │          │          │
    └─────────┴──────────┴──────────┘
              │
              ▼
      In-memory store (server/store.ts)
              │  seeded from
              ▼
      server/data/*.json
              │
              ▼
      Gemini (extract / explain / tutor only)
```

Delivery:

```text
User → Vercel (static dist/ + SPA rewrite) → Express API → in-memory state → Gemini
Local: single port 3000 (Vite dev server + Express middleware)
```

## Data catalog (`server/data/`)

| File | Contents |
|------|----------|
| `careers.json` | 5 career targets |
| `career_skills.json` | 25 career→skill rows with required mastery + importance |
| `prerequisites.json` | 13 prerequisite edges (`hard` / `soft`) |
| `resources.json` | 5 curated learning resources |
| `assessments.json` | 3 assessment questions |

Integrity rule: every `skill_id` referenced in `career_skills.json` and `prerequisites.json` must exist in the skill catalog.

## API overview

All routes are JSON over HTTP. Auth uses `Authorization: Bearer <jwt>`.

| Group | Endpoints |
|-------|-----------|
| Health | `GET /health` |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/forgot-password`, `GET /api/auth/reset-password`, `POST /api/auth/reset-password` |
| Profile | `POST /api/profile/create`, `POST /api/profile/extract`, `PATCH /api/profile/me` |
| Path | `POST /api/path/generate` |
| Progress | `POST /api/progress/activity`, `POST /api/progress/complete`, `GET /api/progress/:learnerId/skills`, `GET /api/progress/dashboard/:learnerId`, `GET /api/progress/notifications/:learnerId`, `GET /api/progress/certificate/:learnerId` |
| Assessment | `POST /api/assessment/start`, `POST /api/assessment/submit`, `GET /api/assessment/:id`, `GET /api/assessment/:id/result` |
| Adaptation | `POST /api/adaptation/recalculate` |
| AI | `POST /api/ai/explain`, `POST /api/ai/tutor` |

## Project structure

```text
src/
  app/          App shell, routes, contexts (learner, theme), verification
  pages/        Landing, Login, ForgotPassword, ResetPassword,
                Dashboard, Roadmap, Skills, Assessment, Tutor, SetGoal
  components/   common/ · dashboard/ · layout/
  services/     api.ts (typed API client) · types/api.ts
  styles/       global.css · motion.css
server/
  routes/       auth, profile, path, progress, assessment, adaptation, ai
  data/         careers, career_skills, prerequisites, resources, assessments
  store.ts      in-memory state + JWT helpers
  pathGenerator.ts  gap analysis + prerequisite-aware roadmap
  geminiTutor.ts    Gemini integration
server.ts       production/single-process entry (Express + Vite middleware)
vite.config.ts  dev entry (Express mounted as Vite middleware)
public/         robots.txt, sitemap.xml, llms.txt, og-image.png
docs/           architecture.md · product.md · deployment.md · judging.md
```

## Design principles

1. Deterministic decisions, AI-assisted understanding.
2. Prerequisites before recommendations.
3. Server-side integrity (identity, scoring, ownership).
4. Adaptive rather than static (assessment results reshape the path).
5. Vertical product flow over isolated screens.
