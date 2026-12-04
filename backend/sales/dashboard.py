"""The dashboard's figures (3.4). Grouping by month and the funnel happen in Python."""

from fastapi import APIRouter, Depends
from sqlalchemy import Connection, String, cast, literal, null, select, union_all

from backend.core.clock import now, start_of_day, today
from backend.core.db import connection
from backend.sales import rules
from backend.sales.schemas import Dashboard
from backend.sales.tables import activities, contacts, deals, stage_changes

router = APIRouter(prefix="/api", tags=["dashboard"])

RECENT = 10


def _won(rows, start, end):
    chosen = [v for v, d in rows if start <= d < end]
    return {"revenue": sum(chosen), "deals": len(chosen)}


def figures(conn: Connection) -> dict:
    t = today()
    months = rules.last_12_months(t)
    window_start = months[0]
    window_end = rules.add_months(months[-1], 1)

    last_month = rules.add_months(months[-1], -1)
    won = conn.execute(
        select(deals.c.value, deals.c.close_date).where(
            deals.c.stage == "won", deals.c.close_date >= min(window_start, last_month), deals.c.close_date < window_end
        )
    ).all()
    won_rows = [(r.value, r.close_date) for r in won]

    open_rows = conn.execute(
        select(deals.c.stage, deals.c.value, deals.c.probability).where(deals.c.stage.in_(rules.OPEN_STAGES))
    ).all()

    by_stage = []
    for key in rules.OPEN_STAGES:
        in_stage = [(r.value, r.probability) for r in open_rows if r.stage == key]
        by_stage.append(
            {
                "stage": key,
                "count": len(in_stage),
                "value": sum(v for v, _ in in_stage),
                "expected": rules.expected_revenue(in_stage),
            }
        )

    # The funnel: deals created in the 12 months, by the furthest stage each has reached.
    created = conn.execute(
        select(deals.c.id, deals.c.value, deals.c.stage).where(
            deals.c.created_at >= start_of_day(window_start)
        )
    ).all()
    history: dict[int, list[str]] = {r.id: [] for r in created}
    if history:
        for change in conn.execute(
            select(stage_changes.c.deal_id, stage_changes.c.from_stage, stage_changes.c.to_stage).where(
                stage_changes.c.deal_id.in_(list(history))
            )
        ):
            history[change.deal_id] += [change.from_stage, change.to_stage]
    funnel = rules.funnel([(r.value, rules.furthest_stage(r.stage, history[r.id])) for r in created])

    return {
        "today": t,
        "this_month": _won(won_rows, *rules.month_range(months[-1])),
        "last_month": _won(won_rows, *rules.month_range(last_month)),
        "open": {
            "value": sum(r.value for r in open_rows),
            "count": len(open_rows),
            "expected": rules.expected_revenue((r.value, r.probability) for r in open_rows),
        },
        "months": [
            {**_won(won_rows, *rules.month_range(m)), "month": m, "so_far": m == months[-1]} for m in months
        ],
        "by_stage": by_stage,
        "funnel": funnel,
        "recent": recent(conn),
    }


def recent(conn: Connection) -> list[dict]:
    moment = now()
    acts = (
        select(
            literal("activity").label("kind"),
            activities.c.id,
            activities.c.occurred_at.label("at"),
            activities.c.type,
            activities.c.description,
            cast(null(), String).label("from_stage"),
            cast(null(), String).label("to_stage"),
            activities.c.contact_id,
            contacts.c.name.label("contact_name"),
            activities.c.deal_id,
            deals.c.name.label("deal_name"),
        )
        .select_from(activities)
        .outerjoin(contacts, contacts.c.id == activities.c.contact_id)
        .outerjoin(deals, deals.c.id == activities.c.deal_id)
        .where(activities.c.occurred_at <= moment)
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
        .limit(RECENT)
    )
    changes = (
        select(
            literal("stage_change").label("kind"),
            stage_changes.c.id,
            stage_changes.c.changed_at.label("at"),
            cast(null(), String).label("type"),
            cast(null(), String).label("description"),
            stage_changes.c.from_stage,
            stage_changes.c.to_stage,
            cast(null(), deals.c.id.type).label("contact_id"),
            cast(null(), String).label("contact_name"),
            stage_changes.c.deal_id,
            deals.c.name.label("deal_name"),
        )
        .select_from(stage_changes)
        .join(deals, deals.c.id == stage_changes.c.deal_id)
        .where(stage_changes.c.changed_at <= moment)
        .order_by(stage_changes.c.changed_at.desc(), stage_changes.c.id.desc())
        .limit(RECENT)
    )
    rows = [dict(r) for r in conn.execute(acts).mappings()] + [dict(r) for r in conn.execute(changes).mappings()]
    rows.sort(key=lambda r: (r["at"], r["kind"] == "activity", r["id"]), reverse=True)
    out = []
    for r in rows[:RECENT]:
        on_deal = r["deal_id"] is not None
        entry = {
            "kind": r["kind"],
            "id": r["id"],
            "at": r["at"],
            "on_kind": "deal" if on_deal else "contact",
            "on": {"id": r["deal_id"], "name": r["deal_name"]}
            if on_deal
            else {"id": r["contact_id"], "name": r["contact_name"]},
        }
        if r["kind"] == "activity":
            entry.update(type=r["type"], description=r["description"])
        else:
            entry.update(from_stage=r["from_stage"], to_stage=r["to_stage"])
        out.append(entry)
    return out


@router.get("/dashboard", response_model=Dashboard)
def dashboard(conn: Connection = Depends(connection)):
    return figures(conn)


