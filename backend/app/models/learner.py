from sqlalchemy import Column, Integer, String, Float
from app.db.database import Base


class Learner(Base):
    __tablename__ = "learners"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    goal = Column(String, nullable=False)
    experience_level = Column(String, nullable=False)
    hours_per_week = Column(Float, nullable=False)
    deadline_months = Column(Integer, nullable=False)
    # Phase 10R.4 — minimum auth. Nullable so pre-auth demo rows and
    # legacy tests (profile/create without credentials) keep working.
    # INTERVIEW: credentials live on the learner row (no parallel identity
    # table) — V1 has one identity per learner, so a second table would be
    # pure join overhead with no second owner.
    email = Column(String, nullable=True, unique=True, index=True)
    password_hash = Column(String, nullable=True)
