from sqlalchemy import Column, DateTime, ForeignKey, Integer, String
from sqlalchemy.sql import func

from app.db.database import Base


# INTERVIEW: reset credentials are OPAQUE, DB-BACKED rows — not JWTs.
# A password reset must be single-use and revocable; a stateless signed token is
# neither (it stays valid until exp even after the password changed), and
# "revoke it" would just mean maintaining the blacklist table this design
# avoids. Lookup is by SHA-256 of the raw token, so a database leak does not
# hand an attacker a usable reset link.
class PasswordResetToken(Base):
    __tablename__ = "password_reset_tokens"

    id = Column(Integer, primary_key=True, index=True)
    learner_id = Column(
        Integer,
        ForeignKey("learners.id"),
        nullable=False,
        index=True,
    )
    # Never the raw token. See class docstring.
    token_hash = Column(String, nullable=False, unique=True, index=True)
    expires_at = Column(DateTime, nullable=False)
    # Set on successful redemption; a second POST with the same token then
    # matches nothing and returns the same generic 400 as a forged token.
    used_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, nullable=False, default=func.now())