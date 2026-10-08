# Password reset — credential issuing and delivery.
#
# DELIVERY: reset links are delivered by SMTP (PASSWORD_RESET_SMTP_*), sent
# with the Python standard library's smtplib/email modules — no new dependency.
#
# Phase 10R.7 — there is deliberately NO log transport. A raw reset token
# written to the application log is a live credential readable by operators,
# log shippers and support tooling, which defeats the point of storing only a
# digest. With no SMTP host configured the link is simply not sent and the API
# response is unchanged (still enumeration-safe); delivery is enabled by
# setting the SMTP env vars.
#
# INTERVIEW: the raw token exists ONLY in the delivered message. The database
# holds a SHA-256 digest, so a database dump yields no usable reset credential,
# and the delivery layer can be swapped (SES, Postmark, SendGrid) without
# touching the issuing logic.
import hashlib
import logging
import os
import secrets
import smtplib
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage

logger = logging.getLogger(__name__)

# Raw token entropy: 32 bytes -> 43 url-safe characters. Long enough that
# guessing is hopeless, short enough to paste into a URL by hand.
TOKEN_BYTES = 32

# Link lifetime. Short by design: a reset token in a mailbox or proxy log is a
# live credential until it expires.
DEFAULT_TOKEN_MINUTES = 30
MAX_TOKEN_MINUTES = 24 * 60


def get_token_minutes() -> int:
    """Reset-token lifetime in minutes, clamped to a sane range."""
    raw = os.getenv("PASSWORD_RESET_TOKEN_MINUTES", "").strip()
    if not raw:
        return DEFAULT_TOKEN_MINUTES
    try:
        value = int(raw)
    except ValueError:
        logger.warning("PASSWORD_RESET_TOKEN_MINUTES is not an integer; using default")
        return DEFAULT_TOKEN_MINUTES
    if value <= 0:
        logger.warning("PASSWORD_RESET_TOKEN_MINUTES must be positive; using default")
        return DEFAULT_TOKEN_MINUTES
    return min(value, MAX_TOKEN_MINUTES)


def generate_raw_token() -> str:
    """Create the raw, high-entropy token that is put in the reset link."""
    return secrets.token_urlsafe(TOKEN_BYTES)


def hash_token(raw_token: str) -> str:
    """Digest a raw token for storage and lookup.

    SHA-256 (not bcrypt) is correct here: the token is 256 bits of random data,
    so there is nothing to brute-force, and bcrypt would make every lookup
    expensive without adding any real protection.
    """
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def compute_expires_at(minutes: int | None = None) -> datetime:
    """Return the naive-UTC expiry matching the stored DateTime columns.

    INTERVIEW: naive UTC (not tz-aware) because SQLite has no native datetime
    type and the existing tables (AssessmentAttempt.created_at) already store
    naive UTC. Mixing the two would make expiry comparisons silently wrong.
    """
    lifetime = minutes if minutes is not None else get_token_minutes()
    return datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(minutes=lifetime)


def is_expired(expires_at: datetime) -> bool:
    return expires_at <= datetime.now(timezone.utc).replace(tzinfo=None)


@dataclass(frozen=True)
class DeliveryResult:
    """Outcome of a delivery attempt. ``delivered`` is False when the link was
    only logged (no SMTP configured) — callers surface that to the operator,
    never to the end user, since the API response is deliberately identical
    either way (no account enumeration)."""

    delivered: bool
    transport: str
    detail: str


def _smtp_configured() -> bool:
    return bool(os.getenv("PASSWORD_RESET_SMTP_HOST", "").strip())


def _build_link(raw_token: str) -> str:
    """Compose the reset URL from the configured frontend base.

    Falls back to a relative path so a missing FRONTEND_BASE_URL produces an
    obviously-incomplete link (visible to the operator) instead of silently
    pointing somewhere wrong.
    """
    base = os.getenv("FRONTEND_BASE_URL", "").strip().rstrip("/")
    if not base:
        return f"/reset-password?token={raw_token}"
    return f"{base}/reset-password?token={raw_token}"


def _send_via_smtp(email: str, raw_token: str) -> DeliveryResult:
    host = os.getenv("PASSWORD_RESET_SMTP_HOST", "").strip()
    port = int(os.getenv("PASSWORD_RESET_SMTP_PORT", "587").strip() or "587")
    sender = os.getenv("PASSWORD_RESET_SMTP_FROM", "").strip() or f"no-reply@{host}"
    user = os.getenv("PASSWORD_RESET_SMTP_USER", "").strip()
    password = os.getenv("PASSWORD_RESET_SMTP_PASSWORD", "")

    link = _build_link(raw_token)

    message = EmailMessage()
    message["Subject"] = "Reset your PathFinder password"
    message["From"] = sender
    message["To"] = email
    message.set_content(
        "We received a request to reset your PathFinder password.\n\n"
        f"Open this link to choose a new password:\n\n{link}\n\n"
        "The link expires shortly and can only be used once. "
        "If you did not request this, you can ignore this email — "
        "your current password still works.\n"
    )

    try:
        with smtplib.SMTP(host, port, timeout=20) as server:
            server.starttls()
            if user:
                server.login(user, password)
            server.send_message(message)
    except Exception:
        # INTERVIEW: a delivery failure must not leak whether the address is
        # registered, and must not 500 into the caller's face — the response is
        # identical either way. The token is invalidated by the caller so a
        # silently-undelivered link cannot be redeemed later.
        logger.exception("Password reset email delivery failed for %s", email)
        return DeliveryResult(
            delivered=False,
            transport="smtp",
            detail="SMTP delivery failed; the reset link was invalidated",
        )

    return DeliveryResult(delivered=True, transport="smtp", detail="sent via SMTP")


def send_password_reset(email: str, raw_token: str) -> DeliveryResult:
    """Deliver a reset link. Never raises.

    Phase 10R.7 — the log fallback is removed: the raw token is never written
    to the application log. With no SMTP host configured nothing is sent, and
    the caller's response stays identical (no account enumeration).
    """
    if _smtp_configured():
        return _send_via_smtp(email, raw_token)

    # Deliberately does NOT log the link or token — see module docstring.
    logger.warning(
        "Password reset requested but PASSWORD_RESET_SMTP_HOST is not configured; "
        "no email was sent."
    )
    return DeliveryResult(
        delivered=False,
        transport="disabled",
        detail=(
            "No SMTP configured; the reset email was not sent. "
            "Set PASSWORD_RESET_SMTP_HOST to enable delivery."
        ),
    )