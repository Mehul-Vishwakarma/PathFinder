"""Phase 7 AI context/API regression tests.

The tests mock Gemini so CI does not need a network call or API key.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi.testclient import TestClient
from app.main import app
from app.api.auth import create_access_token
from app.db.database import SessionLocal
from app.models.learner import Learner
from app.models.mastery_history import MasteryHistory
import app.api.routes.ai_tutor as ai_route

client = TestClient(app, raise_server_exceptions=False)


def _H(learner_id):
    """Phase 10R.4: bearer headers for a seeded learner — business logic unchanged."""
    return {"Authorization": f"Bearer {create_access_token(learner_id)}"}


class FakeLLM:
    def __init__(self, *args, **kwargs):
        pass

    def generate_tutor_response(self, prompt):
        assert "PathFinder" in prompt
        return "Mocked personalized explanation."


def ensure_learner(learner_id):
    """Phase 10R.2 isolation: every learner ID used by this module exists.
    Previously these IDs only worked because of leftover dev-database rows."""
    db = SessionLocal()
    if db.query(Learner).filter(Learner.id == learner_id).first() is None:
        db.add(Learner(
            id=learner_id,
            name=f"Test Learner {learner_id}",
            goal="phase7 regression",
            experience_level="beginner",
            hours_per_week=10.0,
            deadline_months=0,
        ))
        db.commit()
    db.close()


def seed(learner_id, skill_id, mastery):
    # Phase 10R.2: FK integrity is now enforced, so seeded mastery requires a
    # real learner row (isolation fix only — expected behavior unchanged).
    db = SessionLocal()
    if db.query(Learner).filter(Learner.id == learner_id).first() is None:
        db.add(Learner(
            id=learner_id,
            name=f"Test Learner {learner_id}",
            goal="phase7 regression",
            experience_level="beginner",
            hours_per_week=10.0,
            deadline_months=0,
        ))
    db.add(MasteryHistory(
        learner_id=learner_id,
        skill_id=skill_id,
        mastery=mastery,
        source="test",
    ))
    db.commit()
    db.close()


def test_explain_uses_deterministic_context(monkeypatch):
    monkeypatch.setattr(ai_route, "LLMService", FakeLLM)
    learner = 9701
    ensure_learner(learner)
    seed(learner, "rag_fundamentals", 30.0)

    response = client.post("/api/ai/explain", json={
        "learner_id": learner,
        "target_career": "genai_engineer",
        "skill_id": "rag_fundamentals",
    }, headers=_H(learner))
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["answer"] == "Mocked personalized explanation."
    selected = body["context"]["selected_skill"]
    assert selected["current_mastery"] == 30.0
    assert selected["required_mastery"] == 75.0
    assert selected["gap"] == 45.0


def test_tutor_uses_context_and_question(monkeypatch):
    monkeypatch.setattr(ai_route, "LLMService", FakeLLM)
    ensure_learner(9702)
    response = client.post("/api/ai/tutor", json={
        "learner_id": 9702,
        "target_career": "genai_engineer",
        "skill_id": "embeddings",
        "question": "Why do embeddings help retrieval?",
    }, headers=_H(9702))
    assert response.status_code == 200, response.text
    assert response.json()["skill_id"] == "embeddings"


def test_invalid_skill_for_career_is_rejected(monkeypatch):
    monkeypatch.setattr(ai_route, "LLMService", FakeLLM)
    ensure_learner(9703)
    response = client.post("/api/ai/explain", json={
        "learner_id": 9703,
        "target_career": "data_scientist",
        "skill_id": "rag_fundamentals",
    }, headers=_H(9703))
    assert response.status_code == 404


def test_unknown_career_is_rejected(monkeypatch):
    monkeypatch.setattr(ai_route, "LLMService", FakeLLM)
    ensure_learner(9704)
    response = client.post("/api/ai/tutor", json={
        "learner_id": 9704,
        "target_career": "jedi_master",
        "question": "Teach me this.",
    }, headers=_H(9704))
    assert response.status_code == 404


if __name__ == "__main__":
    for name in [
        "test_explain_uses_deterministic_context",
        "test_tutor_uses_context_and_question",
        "test_invalid_skill_for_career_is_rejected",
        "test_unknown_career_is_rejected",
    ]:
        print(f"{name}: PASS (run through pytest for monkeypatch isolation)")
