"""Deals: the table, a deal's page, the stage rules (3.3) and moves on the board (DEAL, STAGE)."""

from typing import Literal

from fastapi import APIRouter, Depends
from sqlalchemy import Connection, case, delete, func, insert, select, update

from backend.core.clock import now, today
from backend.core.db import connection
from backend.core.errors import Invalid
from backend.core.listing import ListParams, list_params, paginate
from backend.core.records import created, fetch, updated
from backend.sales import rules, schemas
from backend.sales.tables import activities, contacts, deals, organizations, stage_changes

router = APIRouter(prefix="/api/deals", tags=["deals"])

DealFilter = Literal["all", "open", "late", "new", "qualified", "proposal", "negotiation", "won", "lost"]


def _row_query():
    return (
        select(
            deals.c.id,
            deals.c.name,
            deals.c.stage,
            deals.c.value,
            deals.c.probability,
            deals.c.close_date,
            deals.c.lost_reason,
            deals.c.organization_id,
            organizations.c.name.label("organization_name"),
            deals.c.contact_id,
            contacts.c.name.label("contact_name"),
        )
        .join(organizations, organizations.c.id == deals.c.organization_id)
        .join(contacts, contacts.c.id == deals.c.contact_id)
    )


def _shape(row, t) -> dict:
    row = dict(row)
    row["organization"] = {"id": row.pop("organization_id"), "name": row.pop("organization_name")}
    row["contact"] = {"id": row.pop("contact_id"), "name": row.pop("contact_name")}
    row["is_late"] = rules.is_late(row["stage"], row["close_date"], t)
    return row


@router.get("", response_model=schemas.DealPage)
def list_deals(
    params: ListParams = Depends(list_params),
    filter: DealFilter = "all",
    conn: Connection = Depends(connection),
):
    t = today()
    query = _row_query()
    if filter == "open":
        query = query.where(deals.c.stage.in_(rules.OPEN_STAGES))
    elif filter == "late":
        query = query.where(deals.c.stage.in_(rules.OPEN_STAGES), deals.c.close_date < t)
    elif filter != "all":
        query = query.where(deals.c.stage == filter)
    page = paginate(
        conn,
        query,
        params,
        search=[deals.c.name, organizations.c.name, contacts.c.name],
        sorts={
            "name": func.lower(deals.c.name),
            "organization": func.lower(organizations.c.name),
            "contact": func.lower(contacts.c.name),
            "stage": case(rules.STAGE_ORDER, value=deals.c.stage, else_=99),
            "value": deals.c.value,
            "probability": deals.c.probability,
            "close_date": deals.c.close_date,
        },
        default_sort="name",
        tie_break=deals.c.id,
    )
    page["items"] = [_shape(r, t) for r in page["items"]]
    return page


def get_deal(conn: Connection, deal_id: int) -> dict:
    row = conn.execute(
        _row_query().add_columns(deals.c.created_at, deals.c.updated_at).where(deals.c.id == deal_id)
    ).mappings().first()
    if row is None:
        fetch(conn, deals, deal_id, "deal")
    deal = _shape(row, today())
    deal["expected_revenue"] = rules.expected_revenue([(deal["value"], deal["probability"])])
    return deal


# Positions


def _column(conn: Connection, stage: str, exclude: int | None):
    query = select(deals.c.id, deals.c.position).where(deals.c.stage == stage)
    if exclude is not None:
        query = query.where(deals.c.id != exclude)
    return conn.execute(query.order_by(deals.c.position, deals.c.id)).mappings().all()


def _renumber(conn: Connection, stage: str, exclude: int | None) -> None:
    cards = _column(conn, stage, exclude)
    for card, position in zip(cards, rules.renumbered(len(cards)), strict=True):
        conn.execute(update(deals).where(deals.c.id == card["id"]).values(position=position))


def place(conn: Connection, stage: str, after_id: int | None, deal_id: int | None) -> float:
    """The position for a card dropped just below `after_id` (None for the top) in a stage's column."""
    for attempt in range(2):
        cards = _column(conn, stage, deal_id)
        if after_id is None:
            above, below = None, (cards[0]["position"] if cards else None)
        else:
            index = next((i for i, c in enumerate(cards) if c["id"] == after_id), None)
            if index is None:
                raise Invalid({"after_id": "That card isn't in this column any more. Refresh and try again."})
            above = cards[index]["position"]
            below = cards[index + 1]["position"] if index + 1 < len(cards) else None
        if rules.needs_renumber(above, below) and attempt == 0:
            _renumber(conn, stage, deal_id)
            continue
        return rules.position_between(above, below)
    raise AssertionError("unreachable")


# The stage rules


def change_stage(
    conn: Connection,
    deal: dict,
    stage: str,
    *,
    after_id: int | None = None,
    lost_reason: str | None = None,
    probability: int | None = None,
) -> dict | None:
    """The one function every stage change goes through (3.3). Returns a contact who became a customer."""
    position = place(conn, stage, after_id, deal["id"])
    if stage == deal["stage"]:
        changes: dict = {"position": position}
        if stage == "lost" and lost_reason:
            changes["lost_reason"] = lost_reason
        conn.execute(update(deals).where(deals.c.id == deal["id"]).values(**changes, **updated()))
        return None

    if stage == "lost" and not lost_reason:
        raise Invalid({"lost_reason": "Choose why the deal was lost."})
    t, moment = today(), now()
    conn.execute(
        insert(stage_changes).values(
            deal_id=deal["id"], from_stage=deal["stage"], to_stage=stage, changed_at=moment, **created()
        )
    )
    if rules.is_open(stage):
        new_probability = probability if probability is not None else rules.usual_probability(stage)
    else:
        new_probability = rules.usual_probability(stage)
    changes = {
        "stage": stage,
        "probability": new_probability,
        "position": position,
        "lost_reason": lost_reason if stage == "lost" else None,
    }
    if stage in ("won", "lost"):
        changes["close_date"] = t
    conn.execute(update(deals).where(deals.c.id == deal["id"]).values(**changes, **updated()))
    if stage == "won":
        return make_customer(conn, deal["contact_id"])
    return None


def make_customer(conn: Connection, contact_id: int) -> dict | None:
    contact = conn.execute(
        select(contacts.c.id, contacts.c.name, contacts.c.status).where(contacts.c.id == contact_id)
    ).mappings().one()
    if contact["status"] == "customer":
        return None
    conn.execute(update(contacts).where(contacts.c.id == contact_id).values(status="customer", **updated()))
    return {"id": contact["id"], "name": contact["name"]}


def _check_contact(conn: Connection, organization_id: int, contact_id: int) -> None:
    org = conn.execute(select(organizations.c.name).where(organizations.c.id == organization_id)).first()
    if org is None:
        raise Invalid({"organization_id": "Choose an organization."})
    contact = conn.execute(
        select(contacts.c.organization_id).where(contacts.c.id == contact_id)
    ).first()
    if contact is None or contact.organization_id != organization_id:
        raise Invalid({"contact_id": f"Choose a main contact from {org.name}."})


@router.get("/{deal_id}", response_model=schemas.Deal)
def read_deal(deal_id: int, conn: Connection = Depends(connection)):
    return get_deal(conn, deal_id)


@router.post("", response_model=schemas.DealSaved, status_code=201)
def create_deal(body: schemas.DealCreate, conn: Connection = Depends(connection)):
    _check_contact(conn, body.organization_id, body.contact_id)
    if body.stage == "lost" and not body.lost_reason:
        raise Invalid({"lost_reason": "Choose why the deal was lost."})
    if body.stage != "lost" and body.lost_reason:
        raise Invalid({"lost_reason": "Only a lost deal has a lost reason."})
    if rules.is_open(body.stage) and body.probability is not None:
        probability = body.probability
    else:
        probability = rules.usual_probability(body.stage)
    deal_id = conn.execute(
        insert(deals).values(
            name=body.name,
            organization_id=body.organization_id,
            contact_id=body.contact_id,
            stage=body.stage,
            value=body.value,
            probability=probability,
            close_date=body.close_date,
            lost_reason=body.lost_reason,
            position=place(conn, body.stage, None, None),
            **created(),
        )
    ).inserted_primary_key[0]
    new_customer = make_customer(conn, body.contact_id) if body.stage == "won" else None
    return {"deal": get_deal(conn, deal_id), "new_customer": new_customer}


@router.patch("/{deal_id}", response_model=schemas.DealSaved)
def update_deal(deal_id: int, body: schemas.DealUpdate, conn: Connection = Depends(connection)):
    current = fetch(conn, deals, deal_id, "deal")
    changes = body.model_dump(exclude_unset=True)
    for required in ("name", "organization_id", "contact_id", "stage", "value", "close_date"):
        if required in changes and changes[required] is None:
            changes.pop(required)

    organization_id = changes.get("organization_id", current["organization_id"])
    contact_id = changes.get("contact_id", current["contact_id"])
    if organization_id != current["organization_id"] or contact_id != current["contact_id"]:
        _check_contact(conn, organization_id, contact_id)

    stage = changes.pop("stage", current["stage"])
    lost_reason = changes.pop("lost_reason", None)
    probability = changes.pop("probability", None)
    close_date = changes.pop("close_date", None)

    # The plain fields first, so a Won deal makes its new main contact a customer.
    if changes:
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**changes, **updated()))
    current = fetch(conn, deals, deal_id, "deal")

    new_customer = None
    later: dict = {}
    if stage != current["stage"]:
        new_customer = change_stage(conn, current, stage, lost_reason=lost_reason, probability=probability)
        # STAGE-4: a deal moved to Won or Lost gets today. A form sends its close date back unchanged,
        # so only a date different from the one the deal had replaces today.
        if not rules.is_open(stage) and close_date == current["close_date"]:
            close_date = None
    else:
        if probability is not None and rules.is_open(stage):
            later["probability"] = probability
        if stage == "lost" and lost_reason:
            later["lost_reason"] = lost_reason
    if close_date is not None:
        later["close_date"] = close_date
    if later:
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**later, **updated()))
    return {"deal": get_deal(conn, deal_id), "new_customer": new_customer}


@router.post("/{deal_id}/move", response_model=schemas.DealSaved)
def move_deal(deal_id: int, body: schemas.MoveRequest, conn: Connection = Depends(connection)):
    current = fetch(conn, deals, deal_id, "deal")
    if body.after_id == deal_id:
        raise Invalid({"after_id": "A card can't go below itself."})
    new_customer = change_stage(conn, current, body.stage, after_id=body.after_id, lost_reason=body.lost_reason)
    return {"deal": get_deal(conn, deal_id), "new_customer": new_customer}


@router.get("/{deal_id}/delete-check", response_model=schemas.DeleteCheck)
def check_delete(deal_id: int, conn: Connection = Depends(connection)):
    deal = fetch(conn, deals, deal_id, "deal")
    acts = conn.execute(select(func.count()).where(activities.c.deal_id == deal_id)).scalar_one()
    changes = conn.execute(select(func.count()).where(stage_changes.c.deal_id == deal_id)).scalar_one()
    return {"can_delete": True, "name": deal["name"], "activities": acts, "stage_changes": changes}


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int, conn: Connection = Depends(connection)):
    fetch(conn, deals, deal_id, "deal")
    conn.execute(delete(deals).where(deals.c.id == deal_id))

