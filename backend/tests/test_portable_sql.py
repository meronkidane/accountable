"""3.1, 3.10: every query goes through SQLAlchemy Core, with no text() or raw SQL strings."""

import re
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
RAW_SQL = re.compile(r"""["'](\s*)(SELECT|INSERT|UPDATE|DELETE|CREATE|DROP|ALTER|PRAGMA)\s""", re.IGNORECASE)
FORBIDDEN = re.compile(r"\b(text|literal_column|exec_driver_sql|strftime)\s*\(")
# The one exception: switching on foreign keys for each SQLite connection, which is setup, not a query.
ALLOWED = {("core/db.py", 'cursor.execute("PRAGMA foreign_keys=ON")')}


def sources():
    for path in BACKEND.rglob("*.py"):
        if "tests" not in path.relative_to(BACKEND).parts:
            yield path


def test_no_raw_sql():
    problems = []
    for path in sources():
        rel = path.relative_to(BACKEND).as_posix()
        for n, line in enumerate(path.read_text().splitlines(), start=1):
            if (rel, line.strip()) in ALLOWED:
                continue
            if FORBIDDEN.search(line) or RAW_SQL.search(line):
                problems.append(f"{rel}:{n}: {line.strip()}")
    assert problems == []


def test_the_check_finds_raw_sql():
    assert FORBIDDEN.search("conn.execute(text('select 1'))")
    assert RAW_SQL.search('q = "SELECT * FROM deals"')
