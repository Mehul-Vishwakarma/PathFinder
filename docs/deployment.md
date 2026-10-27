# PathFinder — Deployment

> Single source of truth for environments, config, and deploy steps.

## Topology

```text
Vercel → static build (dist/) with SPA rewrites (vercel.json)
       → Express API (server.ts) served by the same deployment
State  → in-memory (server/store.ts); resets on redeploy/restart
AI     → Gemini (optional)
```

The app is a single Node process: Express serves `/api/*` and the built SPA. There is no separate Python/Render service and no external database.

## Environment variables

Names only — never commit values. See `.env.example`.

| Variable | Required? | Purpose |
|----------|-----------|---------|
| `PORT` | No | Server port (default `3000`) |
| `NODE_ENV` | No | `production` serves `dist/` statically; otherwise Vite middleware |
| `AUTH_SECRET_KEY` | Prod | JWT signing secret (dev has a hardcoded fallback in `server/store.ts` — always set in prod) |
| `GEMINI_API_KEY` | AI features only | Tutor, explanations, profile extraction |
| `VITE_GEMINI_API_KEY` | Optional | Client-side Gemini access (if used) |
| `VITE_API_BASE_URL` | No | API origin; leave empty for same-origin. Any `:8000`/localhost value is coerced to same-origin for local dev |
| `VITE_AUTH_TIMEOUT_MS` | No | Auth request timeout override |
| `VITE_GOOGLE_SITE_VERIFICATION` | No | Search Console HTML-tag token (ownership only, not a secret) |
| `VITE_BING_SITE_VERIFICATION` | No | Bing Webmaster HTML-tag token |

Generate a secret with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Never commit `.env`.

## Search engine setup

SEO assets ship in `public/`: `robots.txt`, `sitemap.xml` (public routes only), `llms.txt`, `og-image.png`. Canonical/Open Graph/Twitter/JSON-LD tags live in `index.html`; per-route canonical and OG tags are set by `src/components/common/RouteMeta.tsx`.

After each deploy:

1. **Register the property** — Google: <https://search.google.com/search-console> → add property → *URL prefix* → `https://path-finder-zeta-blond.vercel.app/`. Bing: <https://www.bing.com/webmasters>.
2. **Verify** — prefer the DNS TXT record; it works even when a crawler does not execute JavaScript. HTML meta tag is the fallback: set `VITE_GOOGLE_SITE_VERIFICATION` / `VITE_BING_SITE_VERIFICATION` and rebuild (`applySiteVerification()` emits the tag, blank = nothing emitted).
3. **Submit the sitemap** — `https://path-finder-zeta-blond.vercel.app/sitemap.xml`.
4. **Confirm SPA deep links** — the host must rewrite unknown paths to `/index.html` so `/login` and `/reset-password` resolve instead of 404ing. No `vercel.json` is committed in this repo, so this rewrite has to be configured in the Vercel project (or added as `vercel.json` with a catch-all rewrite, excluding `/api/*` and `/health`).

## Local development

Prerequisites: Node.js 20+ (npm).

```bash
npm install
copy .env.example .env       # macOS/Linux: cp — then set values
npm run dev                  # http://localhost:3000 (Express API + Vite SPA)
```

Optional production-style run:

```bash
npm run build                # tsc -b && vite build
npm start                    # tsx server.ts — serves dist/ + API on PORT (default 3000)
```

## Production deploy

1. Deploy to Vercel (static `dist/` + serverless/Node entry) or any Node host.
2. Set `AUTH_SECRET_KEY` and (for AI features) `GEMINI_API_KEY` in the host's environment.
3. Smoke test: `/health` → `/api/auth/register` → `/api/path/generate` → `/api/assessment/start`.

> Note: state is in-memory, so accounts, progress and roadmap data do not persist across restarts or between serverless invocations.

## Verification commands

```bash
npm run typecheck            # tsc -b --noEmit
npm test                     # vitest API smoke tests
npm run build                # typecheck + vite build
```
