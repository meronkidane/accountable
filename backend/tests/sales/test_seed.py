"""Every promise the sample data makes (3.11), the reset, and the large dataset (RUN-5, PERF-2)."""

import re
import time
from collections import Counter
from datetime import date, timedelta

import pytest
from sqlalchemy import func, select

from backend.core.db import make_engine
from backend.sales import rules
from backend.sales.seed import large, sample
from backend.seed import reset
from backend.sales.tables import activities, deals


@pytest.fixture
def data():
    return sample.build()


def test_counts(data):
    assert len(data["organizations"]) == 36
    assert len(data["contacts"]) == 110
    assert len(data["deals"]) == 120
    assert len(data["activities"]) == 450


def test_eight_industries_and_one_to_six_contacts_each(data):
    assert len({o["industry"] for o in data["organizations"]}) == 8
    per_org = Counter(c["organization_id"] for c in data["contacts"])
    assert set(per_org) == {o["id"] for o in data["organizations"]}
    assert all(1 <= n <= 6 for n in per_org.values())


def test_statuses(data):
    statuses = Counter(c["status"] for c in data["contacts"])
    assert statuses == {"lead": 45, "qualified": 25, "customer": 40}


def won_and_lost(data, today):
    won = [d for d in data["deals"] if d["stage"] == "won"]
    lost = [d for d in data["deals"] if d["stage"] == "lost"]
    return won, lost


@pytest.mark.parametrize("day", ["2026-12-03", "2027-01-01", "2027-03-01", "2027-03-31", "2026-07-31", "2028-02-29"])
def test_won_and_lost_on_any_day(day, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TODAY", day)
    today = date.fromisoformat(day)
    data = sample.build()
    won, lost = won_and_lost(data, today)
    months = rules.last_12_months(today)
    assert len(won) == 50 and len(lost) == 22
    assert all(months[0] <= d["close_date"] <= today for d in won + lost)
    per_month = Counter(rules.month_start(d["close_date"]) for d in won)
    assert all(per_month[m] >= 2 for m in months[:-1]), per_month
    assert per_month[months[-1]] >= 1
    assert sum(rules.in_closed_window(d["close_date"], today) for d in won) == 6
    assert sum(rules.in_closed_window(d["close_date"], today) for d in lost) == 4
    assert {d["lost_reason"] for d in lost} == {"price", "timing", "competitor", "no_decision", "other"}


def test_wins_rise_gently(data, today):
    won, _ = won_and_lost(data, today)
    months = rules.last_12_months(today)
    per_month = Counter(rules.month_start(d["close_date"]) for d in won)
    first_half = sum(per_month[m] for m in months[:5])
    second_half = sum(per_month[m] for m in months[5:11])
    assert second_half > first_half


def test_open_deals(data, today):
    open_deals = [d for d in data["deals"] if rules.is_open(d["stage"])]
    assert Counter(d["stage"] for d in open_deals) == {"new": 14, "qualified": 12, "proposal": 12, "negotiation": 10}
    late = [d for d in open_deals if rules.is_late(d["stage"], d["close_date"], today)]
    assert len(late) == 6
    assert all(2 <= (today - d["close_date"]).days <= 40 for d in late)
    on_time = [d for d in open_deals if d not in late]
    assert all(today < d["close_date"] <= today + timedelta(days=155) for d in on_time)
    assert any(d["probability"] != rules.usual_probability(d["stage"]) for d in open_deals)


def test_values(data):
    values = [d["value"] for d in data["deals"]]
    assert all(5_000 <= v <= 80_000 and v % 500 == 0 for v in values)
    assert sum(10_000 <= v <= 35_000 for v in values) > len(values) / 2


def test_every_won_main_contact_is_a_customer(data):
    contacts = {c["id"]: c for c in data["contacts"]}
    for d in data["deals"]:
        assert contacts[d["contact_id"]]["organization_id"] == d["organization_id"]
        if d["stage"] == "won":
            assert contacts[d["contact_id"]]["status"] == "customer"


def test_every_deal_has_a_history_to_its_stage(data):
    changes = {}
    for ch in sorted(data["stage_changes"], key=lambda c: c["changed_at"]):
        changes.setdefault(ch["deal_id"], []).append(ch)
    for d in data["deals"]:
        path = changes.get(d["id"], [])
        if d["stage"] != "new":
            assert path, d
            assert path[-1]["to_stage"] == d["stage"]
            assert all(a["to_stage"] == b["from_stage"] for a, b in zip(path, path[1:]))
            assert path[0]["changed_at"] >= d["created_at"]


def test_follow_ups(data, today):
    open_ones = [a for a in data["activities"] if a["follow_up_date"] and not a["done"]]
    buckets = Counter(rules.follow_up_bucket(a["follow_up_date"], today) for a in open_ones)
    assert buckets == {"overdue": 6, "today": 3, "upcoming": 16}
    assert all(1 <= (today - a["follow_up_date"]).days <= 14 for a in open_ones if a["follow_up_date"] < today)
    assert all((a["follow_up_date"] - today).days <= 21 for a in open_ones)
    done = [a for a in data["activities"] if a["done"]]
    assert len(done) == 40
    assert all(a["follow_up_date"] < today for a in done)


def test_activities_on_contacts_and_deals_with_every_type(data):
    acts = data["activities"]
    assert {a["type"] for a in acts} == {"note", "call", "email"}
    assert any(a["contact_id"] for a in acts) and any(a["deal_id"] for a in acts)
    assert all(a["occurred_at"].date() <= date(2026, 12, 3) for a in acts)


def test_nothing_points_to_a_real_business(data):
    assert all(o["website"].endswith(".example") for o in data["organizations"])
    domains = {o["id"]: o["website"].removeprefix("https://") for o in data["organizations"]}
    for c in data["contacts"]:
        assert c["email"].endswith("@" + domains[c["organization_id"]])
        assert re.fullmatch(r"\(\d{3}\) 555-01\d\d", c["phone"])


def test_same_date_gives_the_same_data():
    assert sample.build() == sample.build()


def test_reset_works_on_an_open_database(tmp_path):
    engine = make_engine(tmp_path / "open.db")
    reset(engine, "sample")
    with engine.connect() as reader:  # another connection holds the file open
        assert reader.execute(select(func.count()).select_from(deals)).scalar_one() == 120
        reset(engine, "empty")
        reset(engine, "sample")
        assert reader.execute(select(func.count()).select_from(activities)).scalar_one() == 450
    engine.dispose()


def test_large_dataset(tmp_path):  # PERF-2
    engine = make_engine(tmp_path / "large.db")
    started = time.perf_counter()
    reset(engine, "large")
    assert time.perf_counter() - started < 10
    data = {t: n for t, n in large.SIZES.items()}
    with engine.connect() as conn:
        from backend.sales.tables import contacts, organizations

        assert conn.execute(select(func.count()).select_from(organizations)).scalar_one() == data["organizations"]
        assert conn.execute(select(func.count()).select_from(contacts)).scalar_one() == data["contacts"]
        assert conn.execute(select(func.count()).select_from(deals)).scalar_one() == data["deals"]
        assert conn.execute(select(func.count()).select_from(activities)).scalar_one() == data["activities"]
        open_count = conn.execute(
            select(func.count()).select_from(deals).where(deals.c.stage.in_(rules.OPEN_STAGES))
        ).scalar_one()
        assert 700 <= open_count <= 900
    engine.dispose()
