"""Deal and contact timelines: activities and stage changes together, newest first (ACT-2, CON-3)."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy import Boolean, Connection, Date, String, cast, func, literal, null, select, union_all

from backend.core.db import UTCDateTime, connection
from backend.core.records import fetch
from backend.sales.schemas import Timeline
from backend.sales.tables import activities, contacts, deals, stage_changes

router = APIRouter(prefix="/api", tags=["timelines"])


def _activity_rows(where):
    return (
        select(
            literal("activity").label("kind"),
            activities.c.id,
            activities.c.occurred_at.label("at"),
            activities.c.type,
            activities.c.description,
            activities.c.follow_up_date,
            activities.c.done,
            cast(null(), String).label("from_stage"),
            cast(null(), String).label("to_stage"),
            activities.c.deal_id,
            deals.c.name.label("deal_name"),
        )
        .select_from(activities)
        .outerjoin(deals, deals.c.id == activities.c.deal_id)
        .where(where)
    )


def _change_rows(where):
    return (
        select(
            literal("stage_change").label("kind"),
            stage_changes.c.id,
            stage_changes.c.changed_at.label("at"),
            cast(null(), String).label("type"),
            cast(null(), String).label("description"),
            cast(null(), Date).label("follow_up_date"),
            cast(null(), Boolean).label("done"),
            stage_changes.c.from_stage,
            stage_changes.c.to_stage,
            stage_changes.c.deal_id,
            deals.c.name.label("deal_name"),
        )
        .select_from(stage_changes)
        .join(deals, deals.c.id == stage_changes.c.deal_id)
        .where(where)
    )


def _page(conn: Connection, combined, offset: int, limit: int, show_deal) -> dict:
    sub = combined.subquery()
    total = conn.execute(select(func.count()).select_from(sub)).scalar_one()
    rows = conn.execute(
        select(sub).order_by(sub.c.at.desc(), sub.c.kind, sub.c.id.desc()).offset(offset).limit(limit)
    ).mappings()
    at_type = UTCDateTime()
    items = []
    for r in rows:
        entry = dict(r)
        at = entry["at"]
        if at is not None and at.tzinfo is None:
            at = at_type.process_result_value(at, None)
        entry["at"] = at
        deal_id, deal_name = entry.pop("deal_id"), entry.pop("deal_name")
        entry["deal"] = {"id": deal_id, "name": deal_name} if deal_id is not None and show_deal(entry) else None
        if entry["kind"] == "stage_change":
            for key in ("type", "description", "follow_up_date", "done"):
                entry.pop(key)
        items.append(entry)
    return {"items": items, "total": total, "offset": offset, "limit": limit}


@router.get("/deals/{deal_id}/timeline", response_model=Timeline)
def deal_timeline(
    deal_id: int,
    offset: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    conn: Connection = Depends(connection),
):
    fetch(conn, deals, deal_id, "deal")
    combined = union_all(_activity_rows(activities.c.deal_id == deal_id), _change_rows(stage_changes.c.deal_id == deal_id))
    return _page(conn, combined, offset, limit, show_deal=lambda _: False)


@router.get("/contacts/{contact_id}/timeline", response_model=Timeline)
def contact_timeline(
    contact_id: int,
    offset: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    conn: Connection = Depends(connection),
):
    fetch(conn, contacts, contact_id, "contact")
    their_deals = select(deals.c.id).where(deals.c.contact_id == contact_id)
    combined = union_all(
        _activity_rows((activities.c.contact_id == contact_id) | activities.c.deal_id.in_(their_deals)),
        _change_rows(stage_changes.c.deal_id.in_(their_deals)),
    )
    return _page(conn, combined, offset, limit, show_deal=lambda _: True)


