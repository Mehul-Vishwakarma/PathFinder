"""Password reset service — issuing and redeeming reset tokens.

Kept out of the route handler (like every other service in this project) so the
HTTP layer stays thin and the token logic is independently testable.
"""
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.api.auth import hash_password
from app.models import Learner, PasswordResetToken
from app.services.password_reset.delivery import (
    DeliveryResult,
    compute_expires_at,
    generate_raw_token,
    hash_token,
    is_expired,
    send_password_reset,
)


class ResetTokenInvalid(Exception):
    """Token missing, malformed, expired, already used, or learnerless.

    One exception for every failure so the route can return a single generic
    400 — the caller learns nothing about which part was wrong, and a probe
    cannot distinguish "expired" from "never existed".
    """


def issue_reset_token(db: Session, learner: Learner) -> tuple[str, datetime]:
    """Create a reset token for a learner and return (raw_token, expires_at).

    Any outstanding tokens for this learner are revoked first: only the most
    recent request can ever succeed, so requesting a new link invalidates a
    leaked older one.
    """
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    outstanding = (
        db.query(PasswordResetToken)
        .filter(PasswordResetToken.learner_id == learner.id)
        .filter(PasswordResetToken.used_at.is_(None))
        .all()
    )
    for existing in outstanding:
        existing.used_at = now

    raw_token = generate_raw_token()
    expires_at = compute_expires_at()
    db.add(
        PasswordResetToken(
            learner_id=learner.id,
            token_hash=hash_token(raw_token),
            expires_at=expires_at,
        )
    )
    return raw_token, expires_at


def deliver_reset_link(email: str, raw_token: str) -> DeliveryResult:
    """Hand the link to the delivery transport."""
    return send_password_reset(email, raw_token)


def _lookup(db: Session, raw_token: str) -> PasswordResetToken | None:
    """Find the row for a raw token. Lookup is by SHA-256 digest, never plaintext."""
    return (
        db.query(PasswordResetToken)
        .filter(PasswordResetToken.token_hash == hash_token(raw_token))
        .first()
    )


def is_token_usable(db: Session, raw_token: str) -> bool:
    """True when the token exists, is unused, and has not expired.

    Read-only: verification must never consume the token, or following the
    emailed link twice (a prefetch, a browser retry) would silently burn it.
    """
    record = _lookup(db, raw_token)
    return record is not None and record.used_at is None and not is_expired(record.expires_at)


def redeem_reset_token(db: Session, raw_token: str, new_password: str) -> Learner:
    """Redeem a raw token, set the new password, and return the learner.

    Raises ResetTokenInvalid for every unusable token so the route can respond
    with one generic 400 regardless of cause.
    """
    now = datetime.now(timezone.utc).replace(tzinfo=None)

    record = _lookup(db, raw_token)
    # A used token is deliberately treated the same as a nonexistent one: the
    # row still exists, so checking only the digest and letting `used_at`
    # decide keeps a replayed link indistinguishable from a forged one.
    if record is None or record.used_at is not None or is_expired(record.expires_at):
        raise ResetTokenInvalid("Invalid or expired reset token")

    learner = db.query(Learner).filter(Learner.id == record.learner_id).first()
    if learner is None:
        raise ResetTokenInvalid("Invalid or expired reset token")

    learner.password_hash = hash_password(new_password)
    # Phase 10R.7 — bump the session epoch. Every bearer token minted before
    # this reset carries the old value and is rejected by get_current_learner,
    # so a reset forced by a compromised password also evicts the attacker's
    # live session instead of leaving it valid until its 24h JWT expiry.
    learner.token_epoch = (learner.token_epoch or 0) + 1
    record.used_at = now

    # INTERVIEW: a successful reset must also kill any OTHER outstanding
    # tokens. Otherwise a link leaked before the password change stays valid
    # for its remaining lifetime and can be replayed to overwrite the new
    # password.
    for sibling in (
        db.query(PasswordResetToken)
        .filter(PasswordResetToken.learner_id == learner.id)
        .filter(PasswordResetToken.id != record.id)
        .filter(PasswordResetToken.used_at.is_(None))
        .all()
    ):
        sibling.used_at = now

    db.commit()
    db.refresh(learner)
    return learner