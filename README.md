# PathFinder — AI-Powered Personalized Learning Path Recommender

PathFinder analyzes your career goal, current skills, and skill gaps to build a prerequisite-aware learning path that adapts as your mastery grows.

## Features

- **Skill-Gap Analysis:** Calculates current vs. required mastery for target careers (GenAI Engineer, AI Engineer, ML Engineer, Data Scientist, Backend Developer).
- **Prerequisite-Aware Roadmaps:** Generates multi-phase learning paths that respect hard and soft skill prerequisites.
- **Interactive Assessments:** Test a skill with instant feedback, scoring, and automatic path adaptation.
- **AI Tutor:** Contextual explanations and tutoring powered by Google Gemini (`gemini-2.5-flash`). Optional — the core app works without a key.
- **Progress & Mastery Dashboard:** Track resources, milestones, certificates, and learning streaks.

## Tech Stack

- **Frontend:** React 18, Vite, TypeScript, Tailwind CSS, Motion, Lucide Icons.
- **Backend:** Express (TypeScript), JWT auth, in-memory state store, Google Gemini API.
- **Runtime:** Single-process full-stack app. Dev runs Vite with Express mounted as middleware; production serves `dist/` + API from `server.ts`.

## Development

```bash
npm install
copy .env.example .env        # macOS/Linux: cp
npm run dev                   # http://localhost:3000
```

| Script | What it does |
|--------|--------------|
| `npm run dev` | Dev server: Express API + Vite SPA on port 3000 |
| `npm run build` | Typecheck + production build to `dist/` |
| `npm start` | Production server (`tsx server.ts`) serving `dist/` + API |
| `npm run typecheck` | Strict TypeScript check (`tsc -b --noEmit`) |
| `npm test` | API smoke tests (vitest + supertest) |
| `npm run preview` | Preview the built frontend only |

### Demo account

A seeded account opens with partial progress, so you can inspect the dashboard without registering:

```text
email:    demo@pathfinder.ai
password: demo1234
```

Accounts and progress live in memory and reset when the server restarts.

## Project layout

```text
src/       React SPA (app, pages, components, services, styles)
server/    Express routes, in-memory store, path generator, Gemini tutor, JSON data
public/    robots.txt, sitemap.xml, llms.txt, og-image.png
docs/      architecture, deployment, product, judging notes
```

See `docs/architecture.md` for the API map and design notes.

## License

See `LICENSE`.
