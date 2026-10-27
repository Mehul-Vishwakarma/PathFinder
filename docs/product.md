# PathFinder — Product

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

Skills sit in a directed graph (13 typed `hard`/`soft` prerequisite edges in `server/data/prerequisites.json`, resolved by `server/pathGenerator.ts`). A skill is `ready` only when its prerequisites meet required mastery — otherwise `blocked`, with the unresolved prerequisites listed in `blocked_by`.

```text
Python → ML Fundamentals → LLM Fundamentals → Embeddings
   → Vector Databases → RAG → Agents
```

Example from the data: `rag_fundamentals` requires `retrieval` + `llm_fundamentals` (hard); a learner asking for RAG with zero embeddings mastery is told to build embeddings first, with the reason attached to the step.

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

- 3 seeded questions in `server/data/assessments.json`; if a skill has no seeded question, `server/routes/assessment.ts` generates a 3-question fallback set so every skill is assessable
- `POST /api/assessment/start` (`learner_id`, `skill_id`, `num_questions` up to the seeded count, optional `target_career`) — correct answers and explanations are stripped before the response
- Server-controlled scoring; the public question payload never contains `correct_index`
- Mastery rule (`server/routes/assessment.ts`): previous mastery (default 30) + 25 when score ≥ 80%, + 15 when ≥ 50%, else + 5; capped at 100
- Skips replays: a submitted assessment session cannot be submitted twice

## Example journey

> "I want to become a GenAI Engineer. I know Python and basic machine learning, but I am new to LLMs and RAG."

PathFinder: goal → learner profile → current skills → skill gap → prerequisite check → learning path → resources → assessment → mastery → adaptation. The learner gets a path based on current learning state, not a generic course list.

## Walkthrough script (5–7 min full, 2–3 min quick)

1. Enter career goal → 2. AI extracts profile → 3. Show skill gaps → 4. Show blocked/ready prerequisites → 5. Generate roadmap → 6. Open a milestone → 7. Take assessment → 8. Show mastery change → 9. Show changed roadmap → 10. Ask AI why the roadmap changed.

One-liner: **PathFinder understands where a learner is, where they want to go, what is missing, what should come first, and how the path should change as mastery improves.**
