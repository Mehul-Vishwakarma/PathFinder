from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import os
from app.api.routes.profile import router as profile_router
from app.api.routes.auth import router as auth_router
from app.api.routes.path import router as path_router
from app.api.routes.progress import router as progress_router
from app.api.routes.assessment import router as assessment_router
from app.api.routes.adaptation import router as adaptation_router
from app.api.routes.ai_tutor import router as ai_tutor_router
from app.api.routes.demo import router as demo_router

from app.db.database import Base, engine, ensure_auth_columns, ensure_performance_indexes
from app.models import (
    Learner,
    Skill,
    LearnerSkill,
    Career,
    CareerSkill,
    Prerequisite,
    Activity,
    Progress,
    MasteryHistory,
    AssessmentAttempt,
    PasswordResetToken,
)

Base.metadata.create_all(bind=engine)
# Phase 10R.4: add auth columns to pre-existing dev databases.
ensure_auth_columns()
# Performance indexes missing from DBs created before the model gained them.
ensure_performance_indexes()

app = FastAPI(
    title="PathFinder API",
    description="AI-Powered Personalized Learning Path Recommender",
    version="0.1.0"
)

# Allow the local React dev server (Vite) to call the API from the browser.
# Origins default to local development hosts; deployed frontend origin(s) can
# be appended via the CORS_ORIGINS env var (comma-separated, e.g. on Render).
# INTERVIEW: env-driven CORS keeps local dev working unchanged while letting
# deployment add origins without a code change per environment.
_CORS_DEFAULT_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
]
_CORS_EXTRA_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "").split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_CORS_DEFAULT_ORIGINS + _CORS_EXTRA_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(path_router)
app.include_router(auth_router)
app.include_router(profile_router)
app.include_router(progress_router)
app.include_router(assessment_router)
app.include_router(adaptation_router)
app.include_router(ai_tutor_router)
app.include_router(demo_router)


@app.get("/")
def root():
    return {
        "message": "PathFinder API is running",
        "version": "0.1.0"
    }


@app.get("/health")
def health_check():
    """Liveness + readiness. The API is only "healthy" when its DB answers.

    A process that is up but cannot reach PostgreSQL would otherwise keep
    reporting healthy and have Render/Vercel route traffic to a backend that
    fails every request. A failed probe returns 503 so it surfaces as
    unhealthy instead.
    """
    from sqlalchemy import text

    from app.db.database import engine

    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception:
        raise HTTPException(
            status_code=503,
            detail={"status": "unhealthy", "database": "unreachable"},
        )
    return {"status": "healthy", "database": "ok"}
