"""Settings, read from environment variables each time they're needed, so tests can change them."""

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB = ROOT / "data" / "accountable.db"


def db_path() -> Path:
    value = os.environ.get("ACCOUNTABLE_DB")
    path = Path(value) if value else DEFAULT_DB
    return path if path.is_absolute() else ROOT / path


def fixed_today() -> str | None:
    return os.environ.get("ACCOUNTABLE_TODAY") or None


def test_mode() -> bool:
    return os.environ.get("ACCOUNTABLE_TEST_MODE") == "1"


def api_port() -> int:
    return int(os.environ.get("ACCOUNTABLE_API_PORT", "8000"))
