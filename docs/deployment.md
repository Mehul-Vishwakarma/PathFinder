# PathFinder - Deployment

> Single source of truth for environments, config, and deploy steps.

## Topology

```text
PathFinder → Render (Node service, render.yaml blueprint)
              Express serves the API and the built SPA (dist/) on one port
AI          → Gemini
```

The frontend and API share an origin, so no CORS configuration and no separate frontend deploy are needed. `CORS_ORIGINS` only matters if you split them onto different hosts.

## Environment variables

Every variable is read by `server/config.ts`; `.env.example` mirrors it exactly. Never commit values.

| Variable | Required? | Purpose |
|----------|-----------|---------|
| `PORT` | No | Server port (default `3000`) |
| `AUTH_SECRET_KEY` | **Prod, fail-closed** | HS256 signing secret for access tokens. Startup aborts in production without it. Generate: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `AUTH_TOKEN_EXPIRY_MINUTES` | No | Access token lifetime (default `10080` = 7 days) |
| `PASSWORD_RESET_TOKEN_MINUTES` | No | Reset link lifetime (default `60`) |
| `GEMINI_API_KEY` | AI features only | Tutor + explanations. Without it AI returns a graceful fallback; everything else works. |
| `VITE_API_BASE_URL` | No | API base URL. Leave empty for the same-origin default. |
| `VITE_GOOGLE_SITE_VERIFICATION` | No | Search Console HTML-tag token (ownership only, not a secret) |
| `VITE_BING_SITE_VERIFICATION` | No | Bing Webmaster HTML-tag token |
| `CORS_ORIGINS` | Split deploys only | Comma-separated allowed origins. Empty = same-origin only. |
| `FRONTEND_BASE_URL` | No | Public frontend origin used to build password reset links |
| `PASSWORD_RESET_SMTP_HOST` | Reset email | SMTP host. Unset → reset links are not emailed and no token is ever logged. |
| `PASSWORD_RESET_SMTP_PORT` | No | SMTP port (default `587`; `465` implies TLS) |
| `PASSWORD_RESET_SMTP_USER` | No | SMTP username |
| `PASSWORD_RESET_SMTP_PASSWORD` | No | SMTP password |
| `PASSWORD_RESET_SMTP_FROM` | No | Sender address (defaults to the SMTP user) |
| `CONTACT_TO_EMAIL` | Contact form | Inbox for `/hire` enquiries. Falls back to `PASSWORD_RESET_SMTP_FROM`. |

Never commit `.env` - verify with `git ls-files | findstr .env` (only `*.example` should be tracked).

## Local development

Prerequisites: Node.js 18+ (npm 9+).

```bash
npm install
copy .env.example .env       # macOS/Linux: cp .env.example .env
npm run dev                  # http://localhost:3000
```

`npm run dev` starts Vite and mounts the Express API as middleware, so the SPA and the API share port 3000. `GET /health` should return `{"status":"healthy"}`.

## Production build

```bash
npm run build                # typecheck + vite build -> dist/
npm start                    # Express serves API + dist/ on PORT (default 3000)
```

`npm start` requires `dist/` to exist - it exits with a clear error if the build is missing. In production mode `AUTH_SECRET_KEY` is mandatory and startup fails fast if it is missing.

## Deploy to Render

`render.yaml` is a Node blueprint: it runs `npm ci && npm run build` and starts with `npm start`, with `healthCheckPath: /health`.

1. Render dashboard → New → Blueprint → select the repo.
2. Set the secrets the blueprint marks `sync: false`: at minimum `AUTH_SECRET_KEY`; add `GEMINI_API_KEY` for AI features.
3. Apply, then smoke test `/health`.

If you split the frontend onto a different host, also set `CORS_ORIGINS` to that origin and `VITE_API_BASE_URL` to the API URL before building.

## Search engine setup

SEO metadata ships in the build: canonical/Open Graph/Twitter/JSON-LD tags in `index.html`, and per-route metadata via `RouteMeta`.

1. **Register the property** - Google: <https://search.google.com/search-console> → add property → *URL prefix*.
2. **Verify.** The HTML meta tag only works if a crawler executes JavaScript, so a DNS TXT record is preferred. Use the meta tag only if you cannot edit DNS: paste the token into `.env` (`VITE_GOOGLE_SITE_VERIFICATION` / `VITE_BING_SITE_VERIFICATION`) and rebuild. `applySiteVerification()` then emits the `<meta>` tag; with the vars blank it emits nothing.
3. **Submit the sitemap** - the sitemap and robots files are static assets under `public/`. Both consoles discover them from `robots.txt` too, but submitting explicitly starts indexing sooner.
4. **Confirm SPA deep links** - `/login` and `/dashboard` must resolve to the app, not 404. The production server serves `index.html` for unknown paths; request one after deploy.

> Current status: config is in place; live-environment smoke test is still pending (no production credentials in this environment). No live demo URL is claimed until the smoke test passes.

## Verification commands

```bash
npm run typecheck            # tsc --noEmit across src, server, tests, and configs
npm test                     # vitest suite
npm run build                # typecheck + vite build
```
