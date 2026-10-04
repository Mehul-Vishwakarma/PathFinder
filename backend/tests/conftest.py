"""Phase 10R.2 test isolation — never use backend/pathfinder.db as test state.

pytest imports conftest.py before collecting test modules, so setting
DATABASE_URL here guarantees app.db.database binds to a fresh temporary
SQLite file for the whole test session. This fixes the known Phase 6
test_2 failure (15 rows vs expected 1) which was caused by rows left over
from development runs in the shared dev database — without changing any
Phase 6 test logic or expected business behavior.
"""
import os
import tempfile
import uuid
from pathlib import Path

# Set BEFORE any app import resolves DATABASE_URL.
_TMP_DIR = Path(tempfile.mkdtemp(prefix="pathfinder-test-"))
os.environ["DATABASE_URL"] = f"sqlite:///{(_TMP_DIR / f'test-{uuid.uuid4().hex}.db').as_posix()}"
