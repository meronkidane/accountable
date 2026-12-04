"""Search everywhere: up to five of each kind, with how many match in all (SRCH)."""

from fastapi import APIRouter, Depends
from sqlalchemy import Connection, func, select

from backend.core.db import connection
from backend.core.listing import search_filter
from backend.sales.schemas import SearchResults
from backend.sales.tables import contacts, deals, organizations

router = APIRouter(prefix="/api", tags=["search"])

LIMIT = 5


def _group(conn: Connection, query, where, order) -> dict:
    query = query.where(where)
    total = conn.execute(select(func.count()).select_from(query.subquery())).scalar_one()
    items = [dict(r) for r in conn.execute(query.order_by(order).limit(LIMIT)).mappings()]
    return {"items": items, "total": total}


@router.get("/search", response_model=SearchResults)
def search(q: str = "", conn: Connection = Depends(connection)):
    q = q.strip()
    if not q:
        empty = {"items": [], "total": 0}
        return {"q": q, "organizations": empty, "contacts": empty, "deals": empty}
    orgs = _group(
        conn,
        select(organizations.c.id, organizations.c.name, organizations.c.industry.label("detail")),
        search_filter(q, [organizations.c.name, organizations.c.website]),
        func.lower(organizations.c.name),
    )
    people = _group(
        conn,
        select(contacts.c.id, contacts.c.name, organizations.c.name.label("detail")).join(
            organizations, organizations.c.id == contacts.c.organization_id
        ),
        search_filter(q, [contacts.c.name, contacts.c.email]),
        func.lower(contacts.c.name),
    )
    found_deals = _group(
        conn,
        select(deals.c.id, deals.c.name, deals.c.stage, deals.c.value, organizations.c.name.label("detail")).join(
            organizations, organizations.c.id == deals.c.organization_id
        ),
        search_filter(q, [deals.c.name]),
        func.lower(deals.c.name),
    )
    return {"q": q, "organizations": orgs, "contacts": people, "deals": found_deals}
