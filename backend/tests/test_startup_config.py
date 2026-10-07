"""Startup config — deployment fixes that once crashed production.

Isolated temporary SQLite databases (never backend/pathfinder.db). Run under
pytest OR plain python:
    python tests/test_startup_config.py

Covers:
  s1  bare postgresql:// pins to the installed psycopg2 driver
  s2  legacy postgres:// normalizes AND pins to psycopg2
  s3  explicit postgresql+psycopg:// rewrites to psycopg2 (not installed otherwise)
  s4  already-pinned postgresql+psycopg2:// passes through untouched
  s5  empty DATABASE_URL still defaults to local SQLite
  s6  ensure_performance_indexes() is idempotent and creates ix_mastery_learner_skill
  s7  demo rate limit trips after quota in production env
  s8  demo rate limit is bypassed in test env (suite creates many sessions)
"""
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import inspect  # noqa: E402

from app.db.database import (  # noqa: E402
    _resolve_database_url,
    ensure_performance_indexes,
    engine,
)


def _resolve_with(url):
    """Resolve as if DATABASE_URL were exactly url (None = unset)."""
    if url is None:
        os.environ.pop("DATABASE_URL", None)
    else:
        os.environ["DATABASE_URL"] = url
    return _resolve_database_url()


def test_s1_bare_postgresql_pins_psycopg2():
    saved = os.environ.get("DATABASE_URL")
    try:
        url = _resolve_with("postgresql://u:p@host/db?sslmode=require")
        assert url == "postgresql+psycopg2://u:p@host/db?sslmode=require", url
    finally:
        _restore_db_url(saved)
    print("s1 bare postgresql:// pins to psycopg2: PASS")


def test_s2_legacy_postgres_scheme_normalizes():
    saved = os.environ.get("DATABASE_URL")
    try:
        url = _resolve_with("postgres://u:p@host/db")
        assert url == "postgresql+psycopg2://u:p@host/db", url
    finally:
        _restore_db_url(saved)
    print("s2 postgres:// normalizes + pins: PASS")


def test_s3_psycopg_driver_rewritten():
    saved = os.environ.get("DATABASE_URL")
    try:
        url = _resolve_with("postgresql+psycopg://u:p@host/db")
        assert url == "postgresql+psycopg2://u:p@host/db", url
    finally:
        _restore_db_url(saved)
    print("s3 postgresql+psycopg:// rewrites to psycopg2: PASS")


def test_s4_pinned_url_untouched():
    saved = os.environ.get("DATABASE_URL")
    try:
        url = _resolve_with("postgresql+psycopg2://u:p@host/db")
        assert url == "postgresql+psycopg2://u:p@host/db", url
    finally:
        _restore_db_url(saved)
    print("s4 pinned url passes through: PASS")


def test_s5_empty_url_defaults_sqlite():
    saved = os.environ.get("DATABASE_URL")
    try:
        url = _resolve_with(None)
        assert url.startswith("sqlite"), url
    finally:
        _restore_db_url(saved)
    print("s5 empty url defaults to sqlite: PASS")


def _restore_db_url(saved):
    if saved is None:
        os.environ.pop("DATABASE_URL", None)
    else:
        os.environ["DATABASE_URL"] = saved


def test_s6_ensure_performance_indexes_idempotent():
    from app.db.database import Base

    # Mirror app startup order: create_all() first, then the backfill.
    Base.metadata.create_all(bind=engine)
    # Twice on purpose — must not raise on the second call.
    ensure_performance_indexes()
    ensure_performance_indexes()
    names = {i["name"] for i in inspect(engine).get_indexes("mastery_history")}
    assert "ix_mastery_learner_skill" in names, names
    print("s6 ensure_performance_indexes idempotent + live: PASS")


def test_s7_demo_rate_limit_trips_in_production():
    from app.api.routes import demo as demo_module

    saved_env = os.environ.get("APP_ENV")
    os.environ["APP_ENV"] = "production"
    demo_module._demo_hits.clear()
    try:
        for _ in range(demo_module._DEMO_RATE_LIMIT):
            assert demo_module._demo_rate_limited("9.9.9.9") is False
        assert demo_module._demo_rate_limited("9.9.9.9") is True
        # A different IP still has its own quota.
        assert demo_module._demo_rate_limited("8.8.8.8") is False
    finally:
        demo_module._demo_hits.clear()
        if saved_env is None:
            os.environ.pop("APP_ENV", None)
        else:
            os.environ["APP_ENV"] = saved_env
    print("s7 demo rate limit trips after quota: PASS")


def test_s8_demo_rate_limit_bypassed_in_test():
    from app.api.routes import demo as demo_module

    saved_env = os.environ.get("APP_ENV")
    os.environ["APP_ENV"] = "test"
    demo_module._demo_hits.clear()
    try:
        for _ in range(demo_module._DEMO_RATE_LIMIT + 5):
            assert demo_module._demo_rate_limited("testclient") is False
    finally:
        demo_module._demo_hits.clear()
        if saved_env is None:
            os.environ.pop("APP_ENV", None)
        else:
            os.environ["APP_ENV"] = saved_env
    print("s8 demo rate limit bypassed in test env: PASS")


if __name__ == "__main__":
    tests = [v for k, v in sorted(globals().items()) if k.startswith("test_")]
    failed = 0
    for t in tests:
        try:
            t()
        except AssertionError as e:
            failed += 1
            print(f"{t.__name__}: FAIL — {e}")
    print(f"{len(tests) - failed}/{len(tests)} startup config checks passed")
    sys.exit(1 if failed else 0)
