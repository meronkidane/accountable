"""What the sample and large datasets share: times, stage paths and positions."""

import random
from datetime import UTC, date, datetime, time, timedelta

from backend.core import settings
from backend.core.clock import now, start_of_day, today
from backend.sales import rules

PATH = ("new", "qualified", "proposal", "negotiation")


class Clock:
    """Turns dates into times for the seed, never later than now."""

    def __init__(self, rng: random.Random):
        self.rng = rng
        self.today = today()
        self.now = now()
        self.fixed = settings.fixed_today() is not None

    def at(self, d: date, hour: int | None = None, minute: int | None = None) -> datetime:
        hour = self.rng.randint(8, 17) if hour is None else hour
        minute = self.rng.randrange(0, 60, 5) if minute is None else minute
        if self.fixed:
            moment = datetime.combine(d, time(hour, minute), tzinfo=UTC)
        else:
            moment = datetime.combine(d, time(hour, minute)).astimezone().astimezone(UTC)
        if moment > self.now:
            floor = start_of_day(self.today)
            # Later than now: some time earlier today instead, over the part of the day gone so far.
            moment = max(floor, self.now - timedelta(minutes=self.rng.randint(5, 6 * 60)))
            moment = min(moment, self.now)
        return moment

    def days_ago(self, days: int) -> date:
        return self.today - timedelta(days=days)


def stage_path(final: str, rng: random.Random) -> list[str]:
    """The stages a deal went through to reach its current one, starting where it was created."""
    if final in PATH:
        end = PATH.index(final)
        stages = [s for i, s in enumerate(PATH[: end + 1]) if i in (0, end) or rng.random() < 0.8]
        return stages
    if final == "won":
        stages = [s for i, s in enumerate(PATH) if i == 0 or rng.random() < 0.85]
        return [*stages, "won"]
    reached = rng.randint(0, 3)
    stages = [s for i, s in enumerate(PATH[: reached + 1]) if i in (0, reached) or rng.random() < 0.8]
    return [*stages, "lost"]


def history(
    clock: Clock, deal_id: int, path: list[str], last_change: date, gap: tuple[int, int] = (3, 12)
) -> tuple[datetime, list[dict]]:
    """Creation time and stage changes, a few days apart, ending on `last_change`."""
    rng = clock.rng
    dates = [last_change]
    for _ in range(len(path) - 1):
        dates.insert(0, dates[0] - timedelta(days=rng.randint(*gap)))
    created_at = clock.at(dates[0] - timedelta(days=rng.randint(0, 5)) if len(path) > 1 else dates[0])
    changes = []
    for i in range(1, len(path)):
        moment = clock.at(dates[i])
        if moment <= created_at:
            moment = created_at + timedelta(minutes=10 * i)
        if changes and moment <= changes[-1]["changed_at"]:
            moment = changes[-1]["changed_at"] + timedelta(minutes=10)
        changes.append(
            {
                "deal_id": deal_id,
                "from_stage": path[i - 1],
                "to_stage": path[i],
                "changed_at": moment,
                "created_at": moment,
                "updated_at": moment,
            }
        )
    return created_at, changes


def set_positions(deals: list[dict]) -> None:
    """Open columns by close date, soonest first; Won and Lost newest first."""
    for stage in rules.STAGE_BY_KEY:
        column = [d for d in deals if d["stage"] == stage]
        if rules.is_open(stage):
            column.sort(key=lambda d: (d["close_date"], d["id"]))
        else:
            column.sort(key=lambda d: (d["close_date"], d["id"]), reverse=True)
        for d, position in zip(column, rules.renumbered(len(column)), strict=True):
            d["position"] = position


def slug(name: str) -> str:
    return "".join(ch for ch in name.lower() if ch.isalnum())
