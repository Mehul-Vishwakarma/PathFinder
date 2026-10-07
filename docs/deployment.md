# PathFinder — Deployment

> Single source of truth for environments, config, and deploy steps.

## Topology

```text
Frontend → Vercel (static dist/, SPA rewrites — frontend/vercel.json)
Backend  → Render  (render.yaml blueprint, healthCheckPath: /health)
Database → Neon PostgreSQL (DATABASE_URL; SQLite is local-only — Render FS is ephemeral)
AI       → Gemini
```

## Environment variables

Names only — never commit values (`backend/.env.example`, `frontend/.env.example`).

| Variable | Required? | Purpose |
|----------|-----------|---------|
| `DATABASE_URL` | Prod only | Neon PostgreSQL string; unset → local SQLite (`backend/pathfinder.db`) |
| `GEMINI_API_KEY` | AI features only | Extraction, tutor, explanations (deterministic engines work without it) |
| `AUTH_SECRET_KEY` | Outside local dev (fail-closed) | HS256 secret; `APP_ENV=development` allows an ephemeral local secret |
| `APP_ENV` | No | `development` locally only; never in shared/prod |
| `AUTH_TOKEN_EXPIRY_MINUTES` | No | Default `1440` (24h) |
| `CORS_ORIGINS` | Prod only | Deployed frontend URL; localhost origins always allowed, never `["*"]` |
| `VITE_API_BASE_URL` | No | Backend URL (default `http://127.0.0.1:8000`) |

Generate a secret with `python -c "import secrets; print(secrets.token_hex(32))"`. Never commit `.env` — verify with `git ls-files | findstr .env` (only `*.example` files should be tracked).

## Local development

Prerequisites: Python 3.11+, Node.js (npm).

```bash
cd backend
python -m venv venv
venv\Scripts\activate        # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
copy .env.example .env       # macOS/Linux: cp — then set values
uvicorn app.main:app --reload   # http://127.0.0.1:8000 (docs at /docs)
```

```bash
cd frontend
npm install
copy .env.example .env       # VITE_API_BASE_URL=http://127.0.0.1:8000
npm run dev                  # http://localhost:5173
```

## Production deploy (manual steps)

Render secrets (`DATABASE_URL`, `GEMINI_API_KEY`, `CORS_ORIGINS`, `AUTH_SECRET_KEY`) are dashboard-only (`sync: false`).

1. Create Neon project → connection string.
2. Render dashboard → New → Blueprint → select repo → set the four secrets → Apply.
3. Deploy Vercel with `root: frontend`; set `VITE_API_BASE_URL` to the Render URL.
4. Smoke test on the live stack: `/health` → profile → path → assessment → adaptation → tutor.

> Current status: config is in place; live-environment smoke test is still pending (no production credentials in this environment). No live demo URL is claimed until step 4 passes.

## Verification commands

```bash
cd backend
python -m pytest -q            # backend suite (101 tests at last local pass: 93 V1 + demo-session + 8 startup-config)
cd ../frontend
npm run typecheck              # strict tsc -b
npm run build                  # typecheck + vite build
```
