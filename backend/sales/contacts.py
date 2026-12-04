"""Contacts: the table, a contact's page, and adding, changing and deleting (CON)."""

from typing import Literal

from fastapi import APIRouter, Depends
from sqlalchemy import Connection, case, delete, func, insert, select, update

from backend.core.clock import today
from backend.core.db import connection
from backend.core.errors import Blocked, Invalid
from backend.core.listing import ListParams, list_params, paginate
from backend.core.records import created, fetch, updated
from backend.sales import schemas
from backend.sales.rules import is_late
from backend.sales.tables import activities, contacts, deals, organizations

router = APIRouter(prefix="/api/contacts", tags=["contacts"])

STATUS_ORDER = {"lead": 0, "qualified": 1, "customer": 2}


def _row_query():
    return select(
        contacts.c.id,
        contacts.c.name,
        contacts.c.status,
        contacts.c.job_title,
        contacts.c.email,
        contacts.c.phone,
        contacts.c.organization_id,
        organizations.c.name.label("organization_name"),
    ).join(organizations, organizations.c.id == contacts.c.organization_id)


def _shape(row) -> dict:
    row = dict(row)
    row["organization"] = {"id": row.pop("organization_id"), "name": row.pop("organization_name")}
    return row


@router.get("", response_model=schemas.ContactPage)
def list_contacts(
    params: ListParams = Depends(list_params),
    status: Literal["lead", "qualified", "customer"] | None = None,
    organization_id: int | None = None,
    conn: Connection = Depends(connection),
):
    query = _row_query()
    if status:
        query = query.where(contacts.c.status == status)
    if organization_id is not None:
        query = query.where(contacts.c.organization_id == organization_id)
    status_rank = case(STATUS_ORDER, value=contacts.c.status, else_=99)
    page = paginate(
        conn,
        query,
        params,
        search=[contacts.c.name, contacts.c.email, contacts.c.job_title, contacts.c.phone, organizations.c.name],
        sorts={
            "name": func.lower(contacts.c.name),
            "status": status_rank,
            "organization": func.lower(organizations.c.name),
            "job_title": func.lower(func.coalesce(contacts.c.job_title, "")),
            "email": func.lower(func.coalesce(contacts.c.email, "")),
            "phone": func.coalesce(contacts.c.phone, ""),
        },
        default_sort="name",
        tie_break=contacts.c.id,
    )
    page["items"] = [_shape(r) for r in page["items"]]
    return page


def get_contact(conn: Connection, contact_id: int) -> dict:
    row = conn.execute(
        _row_query().add_columns(contacts.c.created_at, contacts.c.updated_at).where(contacts.c.id == contact_id)
    ).mappings().first()
    if row is None:
        fetch(conn, contacts, contact_id, "contact")
    t = today()
    their_deals = conn.execute(
        select(deals.c.id, deals.c.name, deals.c.stage, deals.c.value, deals.c.close_date)
        .where(deals.c.contact_id == contact_id)
        .order_by(deals.c.close_date.desc(), deals.c.id)
    ).mappings()
    return {
        **_shape(row),
        "deals": [{**d, "is_late": is_late(d["stage"], d["close_date"], t)} for d in their_deals],
    }


def _check_organization(conn: Connection, org_id: int) -> None:
    exists = conn.execute(select(organizations.c.id).where(organizations.c.id == org_id)).first()
    if exists is None:
        raise Invalid({"organization_id": "Choose an organization."})


@router.get("/{contact_id}", response_model=schemas.Contact)
def read_contact(contact_id: int, conn: Connection = Depends(connection)):
    return get_contact(conn, contact_id)


@router.post("", response_model=schemas.Contact, status_code=201)
def create_contact(body: schemas.ContactCreate, conn: Connection = Depends(connection)):
    _check_organization(conn, body.organization_id)
    values = body.model_dump()
    values["email"] = str(values["email"]) if values["email"] else None
    contact_id = conn.execute(insert(contacts).values(**values, **created())).inserted_primary_key[0]
    return get_contact(conn, contact_id)


def _main_contact_deals(conn: Connection, contact_id: int) -> list[dict]:
    rows = conn.execute(
        select(deals.c.id, deals.c.name)
        .where(deals.c.contact_id == contact_id)
        .order_by(func.lower(deals.c.name), deals.c.id)
    ).mappings()
    return [{"kind": "deal", **r} for r in rows]


@router.patch("/{contact_id}", response_model=schemas.Contact)
def update_contact(contact_id: int, body: schemas.ContactUpdate, conn: Connection = Depends(connection)):
    current = fetch(conn, contacts, contact_id, "contact")
    changes = body.model_dump(exclude_unset=True)
    for required in ("name", "organization_id", "status"):
        if required in changes and changes[required] is None:
            changes.pop(required)
    if "email" in changes and changes["email"] is not None:
        changes["email"] = str(changes["email"])
    new_org = changes.get("organization_id")
    if new_org is not None and new_org != current["organization_id"]:
        _check_organization(conn, new_org)
        blockers = _main_contact_deals(conn, contact_id)
        if blockers:
            raise Blocked(
                f"{current['name']}'s organization can't change while they're the main contact on these deals. "
                "Give each deal another main contact first.",
                blockers,
            )
    conn.execute(update(contacts).where(contacts.c.id == contact_id).values(**changes, **updated()))
    return get_contact(conn, contact_id)


@router.get("/{contact_id}/delete-check", response_model=schemas.DeleteCheck)
def check_delete(contact_id: int, conn: Connection = Depends(connection)):
    contact = fetch(conn, contacts, contact_id, "contact")
    blockers = _main_contact_deals(conn, contact_id)
    count = conn.execute(select(func.count()).where(activities.c.contact_id == contact_id)).scalar_one()
    return {"can_delete": not blockers, "name": contact["name"], "activities": count, "blockers": blockers}


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int, conn: Connection = Depends(connection)):
    contact = fetch(conn, contacts, contact_id, "contact")
    blockers = _main_contact_deals(conn, contact_id)
    if blockers:
        raise Blocked(
            f"{contact['name']} can't be deleted while they're the main contact on these deals. "
            "Give each deal another main contact first.",
            blockers,
        )
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))
