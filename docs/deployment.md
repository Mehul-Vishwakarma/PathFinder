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
| `VITE_GOOGLE_SITE_VERIFICATION` | No | Search Console HTML-tag token (ownership only, not a secret) |
| `VITE_BING_SITE_VERIFICATION` | No | Bing Webmaster HTML-tag token |
| `FRONTEND_BASE_URL` | Prod only | Origin used to build password-reset links |
| `PASSWORD_RESET_SMTP_*` | Reset email | Leave host blank → links are logged instead of emailed |

Generate a secret with `python -c "import secrets; print(secrets.token_hex(32))"`. Never commit `.env` — verify with `git ls-files | findstr .env` (only `*.example` files should be tracked).

## Search engine setup

SEO assets ship in the frontend build: `public/robots.txt` and `public/sitemap.xml` (public routes only — learner screens are `Disallow`ed), canonical/Open Graph/Twitter/JSON-LD tags in `index.html`, and per-route metadata via `RouteMeta`.

After each deploy:

1. **Register the property** — Google: <https://search.google.com/search-console> → add property → *URL prefix* → `https://path-finder-zeta-blond.vercel.app/`. Bing: <https://www.bing.com/webmasters>.
2. **Verify.** Preferred method is the **DNS TXT record** — it works even if a crawler does not execute JavaScript, which matters for a rendered SPA. Use the HTML meta tag only if you cannot edit DNS: paste the generated token into `frontend/.env` (`VITE_GOOGLE_SITE_VERIFICATION` / `VITE_BING_SITE_VERIFICATION`) and rebuild. `applySiteVerification()` then emits the `<meta>` tag; with the vars blank it emits nothing.
3. **Submit the sitemap** — `https://path-finder-zeta-blond.vercel.app/sitemap.xml`. Both consoles discover it from `robots.txt` too, but submitting it explicitly starts indexing sooner.
4. **Confirm SPA deep links** — `vercel.json` rewrites unknown paths to `index.html`, so `/login` and `/demo` resolve instead of 404ing. Request one after deploy; a 404 here means the rewrite is missing and crawlers will drop those URLs.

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
