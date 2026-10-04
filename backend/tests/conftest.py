"""Phase 10R.2 test isolation — never use backend/pathfinder.db as test state.

pytest imports conftest.py before collecting test modules, so setting
DATABASE_URL here guarantees app.db.database binds to a fresh temporary
SQLite file for the whole test session. This fixes the known Phase 6
test_2 failure (15 rows vs expected 1) which was caused by rows left over
from development runs in the shared dev database — without changing any
Phase 6 test logic or expected business behavior.

Phase 10R.4A: the same mechanism supplies an explicit TEST-ONLY signing
secret so app.api.auth never has to fall back to a default (and fails fast
if a test forgets to configure one). It is a fixed test fixture value, never
a production secret, and it is unreachable outside the test session because
app.api.auth requires AUTH_SECRET_KEY from the environment.
"""
import os
import tempfile
import uuid
from pathlib import Path

# Set BEFORE any app import resolves DATABASE_URL.
_TMP_DIR = Path(tempfile.mkdtemp(prefix="pathfinder-test-"))
os.environ["DATABASE_URL"] = f"sqlite:///{(_TMP_DIR / f'test-{uuid.uuid4().hex}.db').as_posix()}"

# Phase 10R.4A — deterministic test signing secret (test fixture only).
os.environ.setdefault("AUTH_SECRET_KEY", "pathfinder-test-only-secret-not-for-deployment-0000")
os.environ.setdefault("APP_ENV", "test")
