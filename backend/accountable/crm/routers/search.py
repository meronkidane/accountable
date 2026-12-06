"""The top bar's search: names only, a few of each kind of record."""

from typing import Annotated

from fastapi import APIRouter, Query
from pydantic import BaseModel
from sqlalchemy import Table, func, select

from accountable import db
from accountable.crm.tables import contacts, deals, organizations

router = APIRouter()

PER_GROUP = 5
MAX_TEXT = 100


class Found(BaseModel):
    id: int
    name: str


class FoundWithOrganization(Found):
    organization_name: str | None


class SearchResults(BaseModel):
    organizations: list[Found]
    contacts: list[FoundWithOrganization]
    deals: list[FoundWithOrganization]


def _matching(table: Table, text: str):
    """Names containing the text, ignoring case. Both sides are lowercased, so the
    match is the same on SQLite and Postgres, and autoescape makes % and _ literal."""
    return func.lower(table.c.name).contains(text.lower(), autoescape=True)


def _with_organization(conn, table: Table, text: str):
    found = (
        select(table.c.id, table.c.name, organizations.c.name.label("organization_name"))
        .select_from(table.outerjoin(organizations, table.c.organization_id == organizations.c.id))
        .where(_matching(table, text))
        .order_by(table.c.name, table.c.id)
        .limit(PER_GROUP)
    )
    return [item._mapping for item in conn.execute(found)]


@router.get("/search")
def search(q: Annotated[str, Query(min_length=1, max_length=MAX_TEXT)]) -> SearchResults:
    with db.reading() as conn:
        found_organizations = conn.execute(
            select(organizations.c.id, organizations.c.name)
            .where(_matching(organizations, q))
            .order_by(organizations.c.name, organizations.c.id)
            .limit(PER_GROUP)
        ).all()
        return SearchResults.model_validate(
            {
                "organizations": [item._mapping for item in found_organizations],
                "contacts": _with_organization(conn, contacts, q),
                "deals": _with_organization(conn, deals, q),
            }
        )
