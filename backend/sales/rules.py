"""The sales rules that need no database, so they're tested on their own."""

from dataclasses import dataclass
from datetime import date, timedelta
from urllib.parse import urlparse


@dataclass(frozen=True)
class Stage:
    key: str
    name: str
    probability: int
    open: bool


STAGES: tuple[Stage, ...] = (
    Stage("new", "New", 10, True),
    Stage("qualified", "Qualified", 25, True),
    Stage("proposal", "Proposal", 50, True),
    Stage("negotiation", "Negotiation", 75, True),
    Stage("won", "Won", 100, False),
    Stage("lost", "Lost", 0, False),
)
STAGE_BY_KEY = {s.key: s for s in STAGES}
STAGE_ORDER = {s.key: i for i, s in enumerate(STAGES)}
OPEN_STAGES = tuple(s.key for s in STAGES if s.open)
FUNNEL_STAGES = ("new", "qualified", "proposal", "negotiation", "won")
LOST_REASON_NAMES = {
    "price": "Price",
    "timing": "Timing",
    "competitor": "Competitor",
    "no_decision": "No decision",
    "other": "Other",
}
CLOSED_WINDOW_DAYS = 30
POSITION_STEP = 1000.0
MIN_GAP = 0.001


def usual_probability(stage: str) -> int:
    return STAGE_BY_KEY[stage].probability


def is_open(stage: str) -> bool:
    return STAGE_BY_KEY[stage].open


def is_late(stage: str, close_date: date, today: date) -> bool:
    """Late from the day after the expected close date, and only while open (STAGE-8)."""
    return is_open(stage) and close_date < today


def follow_up_bucket(follow_up_date: date, today: date) -> str:
    if follow_up_date < today:
        return "overdue"
    if follow_up_date == today:
        return "today"
    return "upcoming"


def in_closed_window(close_date: date, today: date) -> bool:
    """Won and Lost show on the board when today − 30 days ≤ close date ≤ today."""
    return today - timedelta(days=CLOSED_WINDOW_DAYS) <= close_date <= today


def expected_revenue(pairs) -> int:
    """Sum of value × probability ÷ 100, rounded half up to whole dollars at the end."""
    total = sum(value * probability for value, probability in pairs)
    return (total + 50) // 100


# Positions


def position_between(above: float | None, below: float | None) -> float:
    """The place between the card above and the card below. None means no card there."""
    if above is None and below is None:
        return POSITION_STEP
    if above is None:
        return below - POSITION_STEP
    if below is None:
        return above + POSITION_STEP
    return (above + below) / 2


def needs_renumber(above: float | None, below: float | None) -> bool:
    return above is not None and below is not None and (below - above) < MIN_GAP


def renumbered(count: int) -> list[float]:
    return [POSITION_STEP * (i + 1) for i in range(count)]


# Months


def month_start(d: date) -> date:
    return d.replace(day=1)


def add_months(d: date, months: int) -> date:
    index = d.year * 12 + (d.month - 1) + months
    return date(index // 12, index % 12 + 1, 1)


def last_12_months(today: date) -> list[date]:
    """The first day of each of the 11 months before this one, and this one."""
    this = month_start(today)
    return [add_months(this, i) for i in range(-11, 1)]


def month_range(first: date) -> tuple[date, date]:
    """The month as a date range: start included, end excluded."""
    return first, add_months(first, 1)


# Funnel


def furthest_stage(current: str, history: list[str]) -> str:
    """The latest open stage, or Won, the deal has been in. Lost doesn't count."""
    reached = [s for s in [current, *history] if s in FUNNEL_STAGES]
    if not reached:
        return "new"
    return max(reached, key=lambda s: STAGE_ORDER[s])


def funnel(deals: list[tuple[int, str]]) -> list[dict]:
    """From (value, furthest stage) pairs: value and count reaching each stage, and the share carried on."""
    rows = []
    previous_value = None
    for i, key in enumerate(FUNNEL_STAGES):
        reaching = [v for v, furthest in deals if FUNNEL_STAGES.index(furthest) >= i]
        value = sum(reaching)
        share = None if previous_value is None else (round(value / previous_value * 100) if previous_value else 0)
        rows.append({"stage": key, "value": value, "count": len(reaching), "share": share})
        previous_value = value
    return rows


# Websites


def normalize_website(raw: str | None) -> str | None:
    """Adds https:// when left out. Raises ValueError for anything but an http or https address."""
    if raw is None:
        return None
    value = raw.strip()
    if not value:
        return None
    if "://" not in value:
        value = "https://" + value
    parsed = urlparse(value)
    if parsed.scheme not in ("http", "https") or not parsed.netloc or " " in value or "." not in parsed.netloc:
        raise ValueError("Enter a website address such as https://example.com.")
    return value
