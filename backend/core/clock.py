"""Today's date and the current time. ACCOUNTABLE_TODAY fixes the date for tests."""

from datetime import UTC, date, datetime, time

from backend.core import settings


def today() -> date:
    fixed = settings.fixed_today()
    if fixed:
        return date.fromisoformat(fixed)
    return datetime.now().astimezone().date()


def now() -> datetime:
    """The current time in UTC. With a fixed today, it's noon UTC on that day."""
    if settings.fixed_today():
        return datetime.combine(today(), time(12, 0), tzinfo=UTC)
    return datetime.now(UTC)


def start_of_day(d: date) -> datetime:
    """Midnight at the start of a local date, in UTC. With a fixed today, midnight UTC."""
    if settings.fixed_today():
        return datetime.combine(d, time(0, 0), tzinfo=UTC)
    return datetime.combine(d, time(0, 0)).astimezone().astimezone(UTC)
