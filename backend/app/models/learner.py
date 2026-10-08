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
    # Phase 10R.7 — session invalidation counter. Bumped on password reset (and
    # set at register) so every bearer token minted under an older value is
    # rejected by get_current_learner: a reset that exists because a password
    # leaked must also kill the attacker's live session. Default 0 keeps tokens
    # issued before this column existed valid (they carry no epoch claim).
    token_epoch = Column(Integer, nullable=False, default=0, server_default="0")
    # Phase 10R.7 — the account's persisted target career. Previously the
    # career lived only in the client (localStorage) and per-request bodies,
    # so progress/certificates could not be scoped to what the learner is
    # actually working toward. Nullable for pre-existing rows; the API falls
    # back to the V1 default career when it is empty.
    target_career = Column(String, nullable=True)
