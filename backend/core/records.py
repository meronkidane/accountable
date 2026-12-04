"""Small helpers every resource uses: fetching a row or answering 404, and timestamps."""

from typing import Any

from sqlalchemy import Connection, Table, select

from backend.core.clock import now
from backend.core.errors import NotFound


def fetch(conn: Connection, table: Table, record_id: int, kind: str) -> dict[str, Any]:
    row = conn.execute(select(table).where(table.c.id == record_id)).mappings().first()
    if row is None:
        raise NotFound(kind)
    return dict(row)


def created() -> dict[str, Any]:
    t = now()
    return {"created_at": t, "updated_at": t}


def updated() -> dict[str, Any]:
    return {"updated_at": now()}
