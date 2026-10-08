import os
from pathlib import Path

from sqlalchemy import create_engine, event
from sqlalchemy.orm import declarative_base, sessionmaker
from sqlalchemy.pool import StaticPool

# Resolve the default SQLite location relative to the backend/ package so the
# same file is used no matter which directory uvicorn is started from.
_BACKEND_DIR = Path(__file__).resolve().parents[2]
_DEFAULT_SQLITE_URL = f"sqlite:///{(_BACKEND_DIR / 'pathfinder.db').as_posix()}"


def _resolve_database_url() -> str:
    url = os.getenv("DATABASE_URL", "").strip()
    if not url:
        # LOCAL development default: SQLite, no PostgreSQL required.
        return _DEFAULT_SQLITE_URL
    # Some hosts (e.g. Neon/Heroku) hand out postgres:// URLs; SQLAlchemy 2.x
    # expects postgresql://.
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://"):]
    # INTERVIEW: SQLAlchemy 2.x maps bare postgresql:// to the psycopg (v3)
    # driver, which is NOT in requirements.txt — without this pin, Render
    # crashes at startup with ModuleNotFoundError: No module named 'psycopg'.
    # psycopg2-binary is the installed driver, so pin the dialect to it.
    if url.startswith("postgresql://"):
        url = "postgresql+psycopg2://" + url[len("postgresql://"):]
    elif url.startswith("postgresql+psycopg://"):
        url = "postgresql+psycopg2://" + url[len("postgresql+psycopg://"):]
    return url


DATABASE_URL = _resolve_database_url()

_connect_args = (
    {"check_same_thread": False}
    if DATABASE_URL.startswith("sqlite")
    else {}
)

_engine_kwargs = dict(
    connect_args=_connect_args,
    pool_pre_ping=True,
)

# INTERVIEW: SQLite silently ignores FK constraints by default — every new
# connection must enable PRAGMA foreign_keys so orphan learner references are
# rejected instead of quietly persisted. PostgreSQL enforces FKs natively;
# this pragma is a no-op there (never sent to non-SQLite backends).
if DATABASE_URL.startswith("sqlite"):
    # In-memory test databases need a single shared connection across threads
    # so the :memory: schema/data is visible to every SessionLocal.
    if DATABASE_URL == "sqlite://" or DATABASE_URL.endswith(":memory:"):
        _engine_kwargs.update(poolclass=StaticPool)

engine = create_engine(DATABASE_URL, **_engine_kwargs)


@event.listens_for(engine, "connect")
def _enable_sqlite_fk(dbapi_connection, _connection_record):
    if DATABASE_URL.startswith("sqlite"):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)

Base = declarative_base()


def get_db():
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()


def ensure_auth_columns() -> None:
    """Phase 10R.4 — add learners.email/password_hash to pre-existing DBs.

    create_all() creates fresh tables but never alters existing ones, so dev
    databases created before 10R.4 need the two new nullable columns. Safe to
    run on every startup; no-ops when columns already exist.
    """
    from sqlalchemy import inspect, text

    cols = {c["name"] for c in inspect(engine).get_columns("learners")}
    with engine.begin() as conn:
        if "email" not in cols:
            conn.execute(text("ALTER TABLE learners ADD COLUMN email VARCHAR"))
        if "password_hash" not in cols:
            conn.execute(text("ALTER TABLE learners ADD COLUMN password_hash VARCHAR"))
        # Phase 10R.7 — session invalidation counter. Existing rows default to 0
        # so tokens minted before this column stay valid until the next reset.
        if "token_epoch" not in cols:
            conn.execute(
                text(
                    "ALTER TABLE learners ADD COLUMN token_epoch INTEGER "
                    "NOT NULL DEFAULT 0"
                )
            )
        # Phase 10R.7 — persisted target career (nullable; API falls back to the
        # V1 default for rows created before the column existed).
        if "target_career" not in cols:
            conn.execute(text("ALTER TABLE learners ADD COLUMN target_career VARCHAR"))
        # Phase 10R.4A: the broad `except Exception: pass` is gone — IF NOT
        # EXISTS makes this idempotent on both SQLite (3.8+) and PostgreSQL
        # (9.5+), so a genuine failure (e.g. duplicate non-null emails in a
        # hand-edited DB) must surface at startup instead of being swallowed.
        conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ix_learners_email ON learners (email)"))


def ensure_performance_indexes() -> None:
    """Create performance indexes missing from pre-existing databases.

    create_all() creates fresh tables but never alters existing ones, so DBs
    created before an index was added to a model (e.g. the deployed Neon DB)
    need it explicitly. IF NOT EXISTS keeps this idempotent on SQLite and
    PostgreSQL; safe to run on every startup.
    """
    from sqlalchemy import text

    with engine.begin() as conn:
        conn.execute(
            text(
                "CREATE INDEX IF NOT EXISTS ix_mastery_learner_skill "
                "ON mastery_history (learner_id, skill_id)"
            )
        )
