"""Organizations: the table, a record's page, and adding, changing and deleting (ORG)."""

from fastapi import APIRouter, Depends
from sqlalchemy import Connection, delete, func, insert, select, update

from backend.core.clock import today
from backend.core.db import connection
from backend.core.errors import Blocked
from backend.core.listing import ListParams, list_params, paginate
from backend.core.records import created, fetch, updated
from backend.sales import schemas
from backend.sales.rules import OPEN_STAGES, is_late
from backend.sales.tables import contacts, deals, organizations

router = APIRouter(prefix="/api/organizations", tags=["organizations"])


def _counts():
    contact_count = (
        select(func.count())
        .where(contacts.c.organization_id == organizations.c.id)
        .correlate(organizations)
        .scalar_subquery()
    )
    open_deals = (
        select(func.count())
        .where(deals.c.organization_id == organizations.c.id, deals.c.stage.in_(OPEN_STAGES))
        .correlate(organizations)
        .scalar_subquery()
    )
    open_value = (
        select(func.coalesce(func.sum(deals.c.value), 0))
        .where(deals.c.organization_id == organizations.c.id, deals.c.stage.in_(OPEN_STAGES))
        .correlate(organizations)
        .scalar_subquery()
    )
    return contact_count, open_deals, open_value


@router.get("", response_model=schemas.OrganizationPage)
def list_organizations(params: ListParams = Depends(list_params), conn: Connection = Depends(connection)):
    contact_count, open_deals, open_value = _counts()
    query = select(
        organizations.c.id,
        organizations.c.name,
        organizations.c.website,
        organizations.c.industry,
        contact_count.label("contacts"),
        open_deals.label("open_deals"),
        open_value.label("open_value"),
    )
    return paginate(
        conn,
        query,
        params,
        search=[organizations.c.name, organizations.c.website, organizations.c.industry],
        sorts={
            "name": func.lower(organizations.c.name),
            "industry": func.lower(func.coalesce(organizations.c.industry, "")),
            "website": func.lower(func.coalesce(organizations.c.website, "")),
            "contacts": contact_count,
            "open_deals": open_deals,
            "open_value": open_value,
        },
        default_sort="name",
        tie_break=organizations.c.id,
    )


def get_organization(conn: Connection, org_id: int) -> dict:
    org = fetch(conn, organizations, org_id, "organization")
    t = today()
    people = conn.execute(
        select(contacts.c.id, contacts.c.name, contacts.c.job_title, contacts.c.status, contacts.c.email)
        .where(contacts.c.organization_id == org_id)
        .order_by(func.lower(contacts.c.name), contacts.c.id)
    ).mappings().all()
    deal_rows = conn.execute(
        select(deals.c.id, deals.c.name, deals.c.stage, deals.c.value, deals.c.close_date).where(
            deals.c.organization_id == org_id
        )
    ).mappings().all()
    open_rows = sorted(
        (d for d in deal_rows if d["stage"] in OPEN_STAGES), key=lambda d: (d["close_date"], d["id"])
    )
    closed_rows = sorted(
        (d for d in deal_rows if d["stage"] not in OPEN_STAGES), key=lambda d: (d["close_date"], d["id"]), reverse=True
    )
    return {
        **org,
        "contacts": [dict(p) for p in people],
        "deals": [{**d, "is_late": is_late(d["stage"], d["close_date"], t)} for d in open_rows + closed_rows],
        "open_deals": len(open_rows),
        "open_value": sum(d["value"] for d in open_rows),
        "won_value": sum(d["value"] for d in deal_rows if d["stage"] == "won"),
    }


@router.get("/{org_id}", response_model=schemas.Organization)
def read_organization(org_id: int, conn: Connection = Depends(connection)):
    return get_organization(conn, org_id)


@router.post("", response_model=schemas.Organization, status_code=201)
def create_organization(body: schemas.OrganizationCreate, conn: Connection = Depends(connection)):
    org_id = conn.execute(insert(organizations).values(**body.model_dump(), **created())).inserted_primary_key[0]
    return get_organization(conn, org_id)


@router.patch("/{org_id}", response_model=schemas.Organization)
def update_organization(org_id: int, body: schemas.OrganizationUpdate, conn: Connection = Depends(connection)):
    fetch(conn, organizations, org_id, "organization")
    changes = body.model_dump(exclude_unset=True)
    if "name" in changes and changes["name"] is None:
        changes.pop("name")
    conn.execute(update(organizations).where(organizations.c.id == org_id).values(**changes, **updated()))
    return get_organization(conn, org_id)


def _blockers(conn: Connection, org_id: int) -> list[dict]:
    people = conn.execute(
        select(contacts.c.id, contacts.c.name)
        .where(contacts.c.organization_id == org_id)
        .order_by(func.lower(contacts.c.name), contacts.c.id)
    ).mappings()
    their_deals = conn.execute(
        select(deals.c.id, deals.c.name)
        .where(deals.c.organization_id == org_id)
        .order_by(func.lower(deals.c.name), deals.c.id)
    ).mappings()
    return [{"kind": "contact", **p} for p in people] + [{"kind": "deal", **d} for d in their_deals]


@router.get("/{org_id}/delete-check", response_model=schemas.DeleteCheck)
def check_delete(org_id: int, conn: Connection = Depends(connection)):
    org = fetch(conn, organizations, org_id, "organization")
    blockers = _blockers(conn, org_id)
    return {"can_delete": not blockers, "name": org["name"], "blockers": blockers}


@router.delete("/{org_id}", status_code=204)
def delete_organization(org_id: int, conn: Connection = Depends(connection)):
    org = fetch(conn, organizations, org_id, "organization")
    blockers = _blockers(conn, org_id)
    if blockers:
        raise Blocked(
            f"{org['name']} can't be deleted while it has contacts or deals. Move or delete them first.", blockers
        )
    conn.execute(delete(organizations).where(organizations.c.id == org_id))


