# PATHFINDER

**AI-Powered Personalized Learning Path Recommender** — turns a career goal into a prerequisite-aware learning path, then adapts it as mastery changes.

```text
Goal → AI Profile Understanding → Skill Gap Analysis → Prerequisite-Aware Roadmap
→ Learning + Resources → Assessment → Mastery Update → Adaptive Roadmap → AI Explanation
```

> **Status:** V1 engineering complete and locally verified — `83` backend tests passing, frontend typecheck + build green. Deployment config (Render/Vercel/Neon) is in place; live-environment smoke test is still pending, so no live demo URL is claimed yet.

[GitHub](https://github.com/mehulvish13/PathFinder) · [Architecture](docs/architecture.md) · [Screenshots](#screenshots) · Live Demo — *pending deploy verification (see [Deployment](docs/deployment.md))*

## Why different

Generic recommender: `Goal → AI → Course Recommendations`.
PathFinder: `Goal → Learner State → Skill Gap → Prerequisites → Priority → Learning Path → Assessment → Mastery → Adaptation`.

The LLM understands and explains; deterministic backend engines decide gaps, ordering, and mastery. Details: [Product](docs/product.md) · [Judging guide](docs/judging.md).

## Quickstart

Prerequisites: Python 3.11+, Node.js (npm). Gemini key only needed for AI features.

```bash
cd backend
python -m venv venv
venv\Scripts\activate        # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
copy .env.example .env       # macOS/Linux: cp — then set values, never commit .env
uvicorn app.main:app --reload   # http://127.0.0.1:8000 (docs at /docs)
```

```bash
cd frontend
npm install
copy .env.example .env       # VITE_API_BASE_URL=http://127.0.0.1:8000
npm run dev                  # http://localhost:5173
```

Try it (verified against the current backend):

```bash
curl -X POST http://127.0.0.1:8000/api/path/generate -H "Content-Type: application/json" -d "{\"current_skills\":{\"python\":80},\"career_requirements\":[{\"skill_id\":\"python\",\"required_mastery\":70,\"importance\":\"high\"},{\"skill_id\":\"rag_fundamentals\",\"required_mastery\":75,\"importance\":\"critical\"}],\"prerequisites\":[{\"skill_id\":\"rag_fundamentals\",\"prerequisite_skill_id\":\"llm_fundamentals\",\"type\":\"hard\"}]}"
# → {"skill_gaps":[{"skill_id":"rag_fundamentals",...,"gap":75}],"recommendations":[{...,"readiness":"blocked","blocked_by":["llm_fundamentals"]}],...}
```

Demo: register at `/login` → create profile → generate path → take assessment → watch mastery + roadmap update → ask the tutor why.

## Screenshots

> Capture pending — shot list below. Images live in `screenshots/` (`01-landing.png` … `06-before-after.png`) and render here once added. No mockups: every shot from a running build.

| # | File | Must show |
|---|------|-----------|
| 1 | `01-landing.png` | Landing / onboarding, goal input entry |
| 2 | `02-profile.png` | Structured learner profile for a GenAI Engineer goal |
| 3 | `03-gaps.png` | Skill-gap bars (e.g. Python 82%, LLM 42%, Embeddings 28%, RAG 15%) |
| 4 | `04-roadmap.png` | Prerequisite chain `Python → LLM → Embeddings → Vector DB → RAG → Agents` |
| 5 | `05-assessment.png` | Score 8/10 with mastery before 54% → after 72% |
| 6 | `06-before-after.png` | Cleared skills, updated roadmap, tutor answering "Why did my roadmap change?" |

Shot 6 is the money shot — it proves adaptation, not just a chatbot.

## Docs

- [Product](docs/product.md) — flow, differentiation, adaptive loop, demo script
- [Architecture](docs/architecture.md) — AI vs backend, engines, data catalog, API, structure
- [Deployment](docs/deployment.md) — environments, local dev, production steps, verification
- [Judging guide](docs/judging.md) — highlights, security, test evidence, history, limitations, Q&A

## License

MIT — see [LICENSE](LICENSE).
