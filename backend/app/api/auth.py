# Phase 10R.4 — minimum authentication primitives.
#
# INTERVIEW: bcrypt for passwords (salted, adaptive — never plaintext, never
# fast hashes like SHA-256 alone); HS256 JWT for bearer tokens (stateless,
# standard library-grade via PyJWT — no custom crypto). Tokens carry only the
# learner id + expiry, never profile data.
import logging
import os
import secrets
from datetime import datetime, timedelta, timezone
from pathlib import Path

import bcrypt
import jwt

# Load backend/.env if present so a locally generated AUTH_SECRET_KEY is picked
# up (same convention as app/services/ai/llm_service.py). Never overrides
# values already in the environment, so tests keep their explicit test secret.
try:
    from dotenv import load_dotenv

    _env_path = Path(__file__).resolve().parents[2] / ".env"
    if _env_path.exists():
        load_dotenv(dotenv_path=_env_path)
except ImportError:
    pass

logger = logging.getLogger(__name__)

_AUTH_ALGORITHM = "HS256"
_AUTH_EXPIRE_MINUTES = int(os.getenv("AUTH_TOKEN_EXPIRY_MINUTES", "1440"))

# Phase 10R.4A — explicit local-development opt-in. Anything else (including
# APP_ENV unset) is treated as a shared environment, where the secret is
# REQUIRED and a missing one is a startup failure.
_DEVELOPMENT_ENV_VALUES = {"development", "dev", "local"}

_CONFIGURED_SECRET_HINT = (
    "Set AUTH_SECRET_KEY to a random value (see backend/.env.example; "
    "generate one with: python -c \"import secrets; print(secrets.token_hex(32))\"). "
    "For a local-only run with an ephemeral secret, set APP_ENV=development instead."
)


class AuthSecretError(RuntimeError):
    """Raised when no usable signing secret can be resolved."""


def resolve_auth_secret() -> str:
    """Resolve the JWT signing secret. Never returns a publicly known value.

    Order (Phase 10R.4A):
      1. AUTH_SECRET_KEY present  -> use it (any environment, incl. tests)
      2. APP_ENV=development      -> cryptographically random EPHEMERAL secret
         (log a warning; tokens stop validating after a backend restart)
      3. anything else            -> AuthSecretError (fail closed)
    """
    configured = os.getenv("AUTH_SECRET_KEY", "").strip()
    if configured:
        return configured

    environment = os.getenv("APP_ENV", "").strip().lower()
    if environment in _DEVELOPMENT_ENV_VALUES:
        ephemeral = secrets.token_urlsafe(48)
        logger.warning(
            "AUTH_SECRET_KEY not set — using an ephemeral development-only "
            "secret; all tokens are invalidated when the backend restarts."
        )
        return ephemeral

    raise AuthSecretError(
        "AUTH_SECRET_KEY is required outside local development. " + _CONFIGURED_SECRET_HINT
    )


# Resolved once at import so a misconfigured deployment fails immediately at
# startup rather than on the first login attempt.
_AUTH_SECRET = resolve_auth_secret()


def get_token_expiry_minutes() -> int:
    return _AUTH_EXPIRE_MINUTES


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