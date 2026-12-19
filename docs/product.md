# PathFinder - Product

> Single source of truth for what PathFinder is and how the product loop works.
> Design background: `Phase_2A_Learner_Profile.md` and `PATHFINDER_PROJECT_OVERVIEW.md` were folded into this file and `architecture.md` (originals removed 2026-10-05; full history in git).

## Product flow

```text
Goal
 ↓
AI Profile Understanding
 ↓
Skill Gap Analysis
 ↓
Prerequisite-Aware Roadmap
 ↓
Learning + Resources
 ↓
Assessment
 ↓
Mastery Update
 ↓
Adaptive Roadmap
 ↓
AI Explanation
```

Central loop: **Understand → Diagnose → Sequence → Learn → Assess → Adapt.**

## Five questions

1. Where does the learner want to go?
2. What does the learner already know?
3. What skills are missing?
4. What must be learned first?
5. How should the path change after the learner demonstrates mastery?

## Why PathFinder is different

```text
Generic recommender:  Goal → AI → Course Recommendations

PathFinder:           Goal → Learner State → Skill Gap → Prerequisites
                      → Priority → Learning Path → Assessment
                      → Mastery → Adaptation
```

PathFinder does not simply recommend learning resources. It models what the learner already knows, determines what is missing, respects prerequisite relationships, measures mastery, and changes the learning sequence as the learner improves.

## Prerequisite-aware learning

Skills sit in a directed graph (13 edges over 15 unique skills, typed `hard`/`soft`). A skill is `ready` only when its prerequisites meet required mastery - otherwise `blocked` with the unresolved prerequisites listed.

```text
Python → ML Fundamentals → LLM Fundamentals → Embeddings
   → Vector Databases → RAG → Agents
```

Ordering uses Kahn topological sorting with cycle detection (`find_prerequisite_cycle` raises instead of emitting a fake order). Example from the catalog: `rag_fundamentals` requires `retrieval` + `llm_fundamentals` (hard); a learner asking for RAG with zero embeddings mastery is told to build embeddings first, with the reason attached to the step.

## Adaptive learning (the money shot)

```text
BEFORE                    ASSESSMENT              AFTER
LLM Fundamentals            ↓                   LLM Fundamentals ✓
    ↓                   Mastery changes              ↓
Embeddings          (54% → 72% example)         Embeddings ✓
    ↓                                         RAG →
RAG
```

`POST /api/assessment/submit` updates mastery, records `MasteryHistory(source=quiz)`, and can return the recalculated gaps/path/roadmap inline. `POST /api/adaptation/recalculate` reports `cleared_skills`. The frontend refetches after every submission, so the roadmap updates with no manual reload.

## Assessment + mastery

- 20 questions across 6 skills (`python`, `embeddings`, `llm_fundamentals`, `prompt_engineering`, `vector_databases`, `rag_fundamentals`) in `backend/data/assessments.json`
- `POST /api/assessment/start` (`learner_id`, `skill_id`, `num_questions` 1–10, `required_mastery`) - correct answers never leak before submit
- Server-controlled required mastery; answers-only submit; duplicate/replay POSTs are idempotent
- Canonical blend (from `assessment_service.py`): `new_mastery = round(0.3 × previous + 0.7 × assessment_percentage, 2)`
- Every scoring event appends `MasteryHistory(source=quiz)`, visible per-skill and on the global timeline

## Example journey

> "I want to become a GenAI Engineer. I know Python and basic machine learning, but I am new to LLMs and RAG."

PathFinder: goal → learner profile → current skills → skill gap → prerequisite check → learning path → resources → assessment → mastery → adaptation. The learner gets a path based on current learning state, not a generic course list.

## Demo script (5–7 min full, 2–3 min quick)

1. Enter career goal → 2. AI extracts profile → 3. Show skill gaps → 4. Show blocked/ready prerequisites → 5. Generate roadmap → 6. Open a milestone → 7. Take assessment → 8. Show mastery change → 9. Show changed roadmap → 10. Ask AI why the roadmap changed.

One-liner: **PathFinder understands where a learner is, where they want to go, what is missing, what should come first, and how the path should change as mastery improves.**
