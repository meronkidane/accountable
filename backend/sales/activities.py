"""Activities, and the open follow-ups for the dashboard (ACT, DASH-6)."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy import Connection, and_, case, delete, func, insert, select, update

from backend.core.clock import now, today
from backend.core.db import connection
from backend.core.errors import Invalid
from backend.core.records import created, fetch, updated
from backend.sales import rules, schemas
from backend.sales.tables import activities, contacts, deals, organizations

router = APIRouter(prefix="/api", tags=["activities"])


def _check_done(done: bool, follow_up_date) -> None:
    if done and follow_up_date is None:
        raise Invalid({"done": "Only a follow-up can be marked done. Add a follow-up date first."})


@router.post("/activities", response_model=schemas.Activity, status_code=201)
def create_activity(body: schemas.ActivityCreate, conn: Connection = Depends(connection)):
    if (body.contact_id is None) == (body.deal_id is None):
        raise Invalid({"contact_id": "Log the activity on a contact or a deal, not both."})
    if body.contact_id is not None:
        fetch(conn, contacts, body.contact_id, "contact")
    if body.deal_id is not None:
        fetch(conn, deals, body.deal_id, "deal")
    _check_done(body.done, body.follow_up_date)
    values = body.model_dump()
    values["occurred_at"] = values["occurred_at"] or now()
    activity_id = conn.execute(insert(activities).values(**values, **created())).inserted_primary_key[0]
    return fetch(conn, activities, activity_id, "activity")


@router.patch("/activities/{activity_id}", response_model=schemas.Activity)
def update_activity(activity_id: int, body: schemas.ActivityUpdate, conn: Connection = Depends(connection)):
    current = fetch(conn, activities, activity_id, "activity")
    changes = body.model_dump(exclude_unset=True)
    for required in ("type", "description", "occurred_at", "done"):
        if required in changes and changes[required] is None:
            changes.pop(required)
    follow_up_date = changes.get("follow_up_date", current["follow_up_date"])
    if follow_up_date is None:
        if changes.get("done"):
            _check_done(True, None)
        changes["done"] = False
    conn.execute(update(activities).where(activities.c.id == activity_id).values(**changes, **updated()))
    return fetch(conn, activities, activity_id, "activity")


@router.delete("/activities/{activity_id}", status_code=204)
def delete_activity(activity_id: int, conn: Connection = Depends(connection)):
    fetch(conn, activities, activity_id, "activity")
    conn.execute(delete(activities).where(activities.c.id == activity_id))


@router.get("/follow-ups", response_model=schemas.FollowUps)
def list_follow_ups(
    offset: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    conn: Connection = Depends(connection),
):
    t = today()
    open_follow_ups = and_(activities.c.follow_up_date.is_not(None), activities.c.done.is_(False))
    counts = conn.execute(
        select(
            func.count().label("total"),
            func.coalesce(func.sum(case((activities.c.follow_up_date < t, 1), else_=0)), 0).label("overdue"),
            func.coalesce(func.sum(case((activities.c.follow_up_date == t, 1), else_=0)), 0).label("today"),
        ).where(open_follow_ups)
    ).mappings().one()

    deal_org = organizations.alias("deal_org")
    contact_org = organizations.alias("contact_org")
    rows = conn.execute(
        select(
            activities.c.id,
            activities.c.type,
            activities.c.description,
            activities.c.occurred_at,
            activities.c.follow_up_date,
            activities.c.contact_id,
            contacts.c.name.label("contact_name"),
            activities.c.deal_id,
            deals.c.name.label("deal_name"),
            func.coalesce(contact_org.c.id, deal_org.c.id).label("org_id"),
            func.coalesce(contact_org.c.name, deal_org.c.name).label("org_name"),
        )
        .select_from(activities)
        .outerjoin(contacts, contacts.c.id == activities.c.contact_id)
        .outerjoin(contact_org, contact_org.c.id == contacts.c.organization_id)
        .outerjoin(deals, deals.c.id == activities.c.deal_id)
        .outerjoin(deal_org, deal_org.c.id == deals.c.organization_id)
        .where(open_follow_ups)
        .order_by(activities.c.follow_up_date, activities.c.occurred_at, activities.c.id)
        .offset(offset)
        .limit(limit)
    ).mappings()
    items = []
    for r in rows:
        on_deal = r["deal_id"] is not None
        items.append(
            {
                "id": r["id"],
                "type": r["type"],
                "description": r["description"],
                "occurred_at": r["occurred_at"],
                "follow_up_date": r["follow_up_date"],
                "bucket": rules.follow_up_bucket(r["follow_up_date"], t),
                "on_kind": "deal" if on_deal else "contact",
                "on": {"id": r["deal_id"], "name": r["deal_name"]}
                if on_deal
                else {"id": r["contact_id"], "name": r["contact_name"]},
                "organization": {"id": r["org_id"], "name": r["org_name"]},
            }
        )
    total, overdue, due_today = counts["total"], counts["overdue"], counts["today"]
    return {
        "today": t,
        "items": items,
        "counts": {"total": total, "overdue": overdue, "today": due_today, "upcoming": total - overdue - due_today},
        "offset": offset,
        "limit": limit,
    }
