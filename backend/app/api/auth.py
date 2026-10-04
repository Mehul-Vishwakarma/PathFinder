# Phase 10R.4 — minimum authentication primitives.
#
# INTERVIEW: bcrypt for passwords (salted, adaptive — never plaintext, never
# fast hashes like SHA-256 alone); HS256 JWT for bearer tokens (stateless,
# standard library-grade via PyJWT — no custom crypto). Tokens carry only the
# learner id + expiry, never profile data.
import os
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt

# INTERVIEW: secret from env, dev-only fallback clearly labeled. The fallback
# exists so `pytest` and local Vite dev work with zero setup; any deployment
# sets AUTH_SECRET_KEY alongside DATABASE_URL/CORS_ORIGINS.
_AUTH_SECRET = os.getenv("AUTH_SECRET_KEY", "").strip() or "dev-only-insecure-secret-change-me"
_AUTH_ALGORITHM = "HS256"
_AUTH_EXPIRE_MINUTES = int(os.getenv("AUTH_TOKEN_EXPIRY_MINUTES", "1440"))


def get_token_expiry_minutes() -> int:
    return _AUTH_EXPIRE_MINUTES


def is_dev_secret() -> bool:
    return _AUTH_SECRET == "dev-only-insecure-secret-change-me"


def hash_password(password: str) -> str:
    """bcrypt-hash a plaintext password. Never store or log the input."""
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    """Constant-time-ish bcrypt check; False on any malformed hash."""
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def create_access_token(learner_id: int) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(learner_id),
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=_AUTH_EXPIRE_MINUTES)).timestamp()),
    }
    return jwt.encode(payload, _AUTH_SECRET, algorithm=_AUTH_ALGORITHM)


def decode_access_token(token: str) -> int:
    """Return the learner id from a valid token, or raise ValueError (→ 401).

    Never leaks jwt internals — callers map every failure to a generic
    "Invalid authentication credentials" response.
    """
    try:
        payload = jwt.decode(token, _AUTH_SECRET, algorithms=[_AUTH_ALGORITHM])
    except jwt.PyJWTError as e:
        raise ValueError(f"invalid token: {e}") from e
    try:
        return int(payload["sub"])
    except (KeyError, TypeError, ValueError) as e:
        raise ValueError("token missing subject") from e
