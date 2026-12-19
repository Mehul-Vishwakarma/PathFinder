# PathFinder - AI-Powered Personalized Learning Path Recommender

PathFinder analyzes your career goal, current skills, and skill gaps to build a prerequisite-aware learning path that adapts as your mastery grows.

**Live demo:** https://path-finder-zeta-blond.vercel.app/

## Verified catalog and test counts

Seed data in `server/data/*.json` (counted from the files in this repo):

| Data | Count |
|---|---|
| Careers | 5 |
| Unique skills | 15 |
| Career-skill requirements | 25 rows |
| Prerequisite edges | 13 (11 hard, 2 soft) |
| Assessment questions | 3 |
| Resources | 5 |

Backend: Express + TypeScript with 9 route modules
(`auth · demo · profile · path · progress · assessment · adaptation · ai · contact`),
JWT authentication with bcrypt. Gemini (`gemini-2.5-flash`) explains decisions
but never makes them — gap ranking (`gap × importance`) and prerequisite
ordering are deterministic, with a deterministic fallback when the AI call fails.

Tests: 33 Vitest/Supertest cases across 4 suites — api 9, config 11, contact 5,
pathGenerator 8 (`npm test`).

> State is deliberately in-memory for the demo: accounts, mastery and reset
> tokens reset on server restart. This demo is not production-ready as a data
> product until the store is replaced with persistence.

## Features

- **Skill-Gap Analysis:** Automatically calculates current vs. required mastery for various target careers (GenAI Engineer, AI Engineer, ML Engineer, Data Scientist, Backend Developer).
- **Prerequisite-Aware Roadmaps:** Generates multi-phase learning paths respecting hard and soft skill prerequisites.
- **Interactive Assessments:** Test your knowledge on individual skills with instant feedback, scoring, and automated path adaptation.
- **AI Tutor:** Instant contextual explanations and tutoring powered by Google Gemini AI (`gemini-2.5-flash`).
- **One-Click Demo Mode:** Instant interactive access with pre-configured learner personas.
- **Progress & Mastery Dashboard:** Track resources, milestones, certificates, and learning streaks.

## Tech Stack

- **Frontend:** React 18, Vite, TypeScript, Tailwind CSS, Motion, Lucide Icons.
- **Backend:** Node.js Express server (TypeScript), JWT Authentication, In-Memory State Store, Google Gemini API integration.
- **Deployment:** Single port full-stack setup running on Port 3000.

## Getting Started

Prerequisites: Node.js 18+ (npm 9+).

```bash
npm install
copy .env.example .env       # macOS/Linux: cp .env.example .env
npm run dev                  # http://localhost:3000
```

`npm run dev` starts Vite with the Express API mounted as middleware, so the SPA and the API share a single origin on port 3000. `GET /health` returns `{"status":"healthy"}`.

### Production

```bash
npm run build                # typecheck + vite build -> dist/
npm start                    # Express serves the API and dist/ on PORT (default 3000)
```

`npm start` requires `dist/` to exist and, in production mode, refuses to start without `AUTH_SECRET_KEY`.

## Scripts

| Script | Purpose |
|--------|---------|
| `npm run dev` | Vite dev server + Express API on port 3000 |
| `npm run build` | Typecheck, then build the SPA into `dist/` |
| `npm start` | Production server: API + built SPA on one port |
| `npm run typecheck` | `tsc --noEmit` across `src`, `server`, `tests`, and configs |
| `npm test` | Vitest suite (config, path generation, API) |
| `npm run preview` | Preview the built SPA with Vite |

## Configuration

All environment variables are declared in `server/config.ts` and mirrored in `.env.example`. Never commit `.env`.

| Variable | Required? | Purpose |
|----------|-----------|---------|
| `AUTH_SECRET_KEY` | **Prod, fail-closed** | JWT signing secret. Startup aborts in production without it. |
| `GEMINI_API_KEY` | AI features only | Tutor and explanations. The rest of the app works without it. |
| `PORT` | No | Server port (default `3000`) |
| `AUTH_TOKEN_EXPIRY_MINUTES` | No | Access token lifetime (default 7 days) |
| `PASSWORD_RESET_TOKEN_MINUTES` | No | Reset link lifetime (default 60 minutes) |
| `CORS_ORIGINS` | Split deploys only | Comma-separated allowed origins. Empty = same-origin only. |
| `FRONTEND_BASE_URL` | No | Public frontend origin used to build password reset links |
| `PASSWORD_RESET_SMTP_*` | Reset email | SMTP credentials. Unset → reset links are not emailed. |
| `CONTACT_TO_EMAIL` | Contact form | Inbox for `/hire` enquiries. Falls back to `PASSWORD_RESET_SMTP_FROM`. |
| `VITE_API_BASE_URL` | No | API base URL. Leave empty for the same-origin default. |
| `VITE_GOOGLE_SITE_VERIFICATION` | No | Search Console HTML-tag token |
| `VITE_BING_SITE_VERIFICATION` | No | Bing Webmaster HTML-tag token |

## Data and state

`server/data/*.json` holds the **seed** catalog (careers, career-skill requirements, prerequisites, resources, assessment questions). It is read at startup and never written back.

Learner state - accounts, skill mastery, progress, assessment records, reset tokens - lives **in memory** in `server/store.ts` and is **lost when the server restarts**. This is deliberate for demo mode and keeps the deploy free of a database. Deploying with a durable store means replacing the `Map`s in `server/store.ts` with persistence; the route and generator code does not need to change.

## Project layout

```text
server.ts            # production entry: Express serves API + dist/ on one port
vite.config.ts       # dev entry: Vite + the same Express API as middleware
server/
  app.ts             # createApiApp() - the single route table
  config.ts          # all environment variables, read lazily
  store.ts           # in-memory state + JWT issue/verify
  pathGenerator.ts   # skill gaps, recommendations, path, roadmap
  geminiTutor.ts     # Gemini client
  mailer.ts          # password reset + contact email (SMTP)
  routes/            # auth · demo · profile · path · progress · assessment · adaptation · ai · contact
  data/              # seed JSON (read-only)
src/                 # React SPA (app · pages · components · services · styles · types)
tests/               # vitest suites
docs/                # architecture · product · deployment · judging
```

See `docs/architecture.md` for the full design and `docs/deployment.md` for deployment steps.

## License

MIT - see `LICENSE`.
