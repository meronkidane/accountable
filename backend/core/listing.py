"""Search, sort and paging for the tables (TABLE-1 to TABLE-3), done in the database."""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from typing import Any, Literal

from fastapi import Query
from sqlalchemy import ColumnElement, Connection, Select, func, or_, select

MAX_PAGE_SIZE = 100


@dataclass
class ListParams:
    q: str | None
    sort: str | None
    order: Literal["asc", "desc"]
    page: int
    page_size: int


def list_params(
    q: str | None = None,
    sort: str | None = None,
    order: Literal["asc", "desc"] = "asc",
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=MAX_PAGE_SIZE),
) -> ListParams:
    return ListParams(q=(q or "").strip() or None, sort=sort, order=order, page=page, page_size=page_size)


def like_pattern(q: str) -> str:
    """Matches any part of the text, with % and _ taken as plain characters."""
    escaped = q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"


def search_filter(q: str, columns: Sequence[ColumnElement[Any]]) -> ColumnElement[bool]:
    pattern = like_pattern(q)
    return or_(*(col.ilike(pattern, escape="\\") for col in columns))


def paginate(
    conn: Connection,
    query: Select,
    params: ListParams,
    *,
    search: Sequence[ColumnElement[Any]],
    sorts: Mapping[str, ColumnElement[Any]],
    default_sort: str,
    tie_break: ColumnElement[Any],
) -> dict[str, Any]:
    if params.q:
        query = query.where(search_filter(params.q, search))
    total = conn.execute(select(func.count()).select_from(query.order_by(None).subquery())).scalar_one()
    key = params.sort if params.sort in sorts else default_sort
    expr = sorts[key]
    ordering = expr.desc() if params.order == "desc" else expr.asc()
    tie = tie_break.desc() if params.order == "desc" else tie_break.asc()
    rows = conn.execute(
        query.order_by(ordering, tie).limit(params.page_size).offset((params.page - 1) * params.page_size)
    ).mappings().all()
    return {"items": [dict(r) for r in rows], "total": total, "page": params.page, "page_size": params.page_size}
