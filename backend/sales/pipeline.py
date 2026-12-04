"""The board: open deals, and Won and Lost from the last 30 days (PIPE-1, PIPE-6)."""

from datetime import timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import Connection, and_, or_, select

from backend.core.clock import today
from backend.core.db import connection
from backend.sales import rules
from backend.sales.schemas import Pipeline
from backend.sales.tables import deals, organizations

router = APIRouter(prefix="/api", tags=["pipeline"])


@router.get("/pipeline", response_model=Pipeline)
def board(conn: Connection = Depends(connection)):
    t = today()
    since = t - timedelta(days=rules.CLOSED_WINDOW_DAYS)
    rows = conn.execute(
        select(
            deals.c.id,
            deals.c.name,
            deals.c.stage,
            deals.c.value,
            deals.c.probability,
            deals.c.close_date,
            deals.c.lost_reason,
            deals.c.contact_id,
            deals.c.organization_id,
            organizations.c.name.label("organization_name"),
        )
        .join(organizations, organizations.c.id == deals.c.organization_id)
        .where(
            or_(
                deals.c.stage.in_(rules.OPEN_STAGES),
                and_(deals.c.close_date >= since, deals.c.close_date <= t),
            )
        )
        .order_by(deals.c.position, deals.c.id)
    ).mappings()
    cards: dict[str, list[dict]] = {s.key: [] for s in rules.STAGES}
    for r in rows:
        card = dict(r)
        card["organization"] = {"id": card.pop("organization_id"), "name": card.pop("organization_name")}
        card["is_late"] = rules.is_late(card["stage"], card["close_date"], t)
        cards[card.pop("stage")].append(card)

    columns = []
    for s in rules.STAGES:
        col = cards[s.key]
        columns.append(
            {
                "stage": s.key,
                "cards": col,
                "count": len(col),
                "value": sum(c["value"] for c in col),
                "expected": rules.expected_revenue((c["value"], c["probability"]) for c in col) if s.open else None,
            }
        )
    open_cards = [c for key in rules.OPEN_STAGES for c in cards[key]]
    return {
        "today": t,
        "columns": columns,
        "open_count": len(open_cards),
        "open_value": sum(c["value"] for c in open_cards),
        "open_expected": rules.expected_revenue((c["value"], c["probability"]) for c in open_cards),
    }
