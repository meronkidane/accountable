"""DASH-1 to DASH-5, DASH-7, DASH-8, against hand counts on small known data."""

from datetime import UTC, datetime, timedelta

import pytest

from backend.sales import rules


@pytest.fixture
def known(client, build, today):
    """Today is Dec 3, 2026."""
    org = build.org()
    c = build.contact(org["id"])
    mk = lambda **kw: build.deal(org["id"], c["id"], **kw)  # noqa: E731
    mk(name="Won Dec 1", stage="won", value=10_000, close_date="2026-12-01")
    mk(name="Won Nov 30", stage="won", value=20_000, close_date="2026-11-30")
    mk(name="Won Nov 2", stage="won", value=5_000, close_date="2026-11-02")
    mk(name="Won Jan", stage="won", value=7_000, close_date="2026-01-15")
    mk(name="Won last year", stage="won", value=99_000, close_date="2025-12-31")
    mk(name="Lost Dec", stage="lost", lost_reason="price", value=50_000, close_date="2026-12-02")
    mk(name="New", stage="new", value=1_000)
    mk(name="Proposal A", stage="proposal", value=3_000)
    mk(name="Proposal B", stage="proposal", value=1_001, probability=50)
    mk(name="Negotiation", stage="negotiation", value=4_000, probability=80)
    return org, c


def test_headline_figures(client, known):  # DASH-1
    d = client.get("/api/dashboard").json()
    assert d["today"] == "2026-12-03"
    assert d["this_month"] == {"revenue": 10_000, "deals": 1}
    assert d["last_month"] == {"revenue": 25_000, "deals": 2}
    # 1000*10 + 3000*50 + 1001*50 + 4000*80 = 10000 + 150000 + 50050 + 320000 = 530050 → $5,300.50 → $5,301
    assert d["open"] == {"value": 9_001, "count": 4, "expected": 5_301}


def test_the_12_months(client, known):  # DASH-2, DASH-3
    months = client.get("/api/dashboard").json()["months"]
    assert [m["month"] for m in months][0] == "2026-01-01" and months[-1]["month"] == "2026-12-01"
    assert [m["so_far"] for m in months] == [False] * 11 + [True]
    by = {m["month"]: (m["revenue"], m["deals"]) for m in months}
    assert by["2026-01-01"] == (7_000, 1)
    assert by["2026-11-01"] == (25_000, 2)
    assert by["2026-12-01"] == (10_000, 1)
    assert sum(m["deals"] for m in months) == 4  # last year's win is outside


def test_a_deal_won_today_counts_this_month(client, build, known):  # DASH-8
    org, c = known
    deal = build.deal(org["id"], c["id"], name="Today", value=2_000)
    build.move(deal["id"], "won")
    d = client.get("/api/dashboard").json()
    assert d["this_month"] == {"revenue": 12_000, "deals": 2}
    assert d["open"]["count"] == 4


def test_pipeline_by_stage(client, known):  # DASH-4
    by_stage = client.get("/api/dashboard").json()["by_stage"]
    assert by_stage == [
        {"stage": "new", "count": 1, "value": 1_000, "expected": 100},
        {"stage": "qualified", "count": 0, "value": 0, "expected": 0},
        {"stage": "proposal", "count": 2, "value": 4_001, "expected": 2_001},
        {"stage": "negotiation", "count": 1, "value": 4_000, "expected": 3_200},
    ]


def test_funnel(client, build, today):  # DASH-5
    org = build.org()
    c = build.contact(org["id"])
    a = build.deal(org["id"], c["id"], name="A", value=100)  # stays New
    b = build.deal(org["id"], c["id"], name="B", value=200)
    build.move(b["id"], "proposal")
    build.move(b["id"], "lost", lost_reason="price")  # furthest: proposal
    w = build.deal(org["id"], c["id"], name="W", value=300)
    build.move(w["id"], "won")
    build.deal(org["id"], c["id"], name="L", value=400, stage="lost", lost_reason="other")  # only ever Lost: New
    funnel = client.get("/api/dashboard").json()["funnel"]
    assert [(f["stage"], f["value"], f["count"], f["share"]) for f in funnel] == [
        ("new", 1_000, 4, None),
        ("qualified", 500, 2, 50),
        ("proposal", 500, 2, 100),
        ("negotiation", 300, 1, 60),
        ("won", 300, 1, 100),
    ]
    assert a  # A counts at New only


def test_recent_activity_is_the_10_newest_and_skips_the_future(client, build):  # DASH-7
    org, contact, (deal,) = build.setup()
    base = datetime(2026, 12, 1, 9, tzinfo=UTC)
    for i in range(12):
        build.activity(contact_id=contact["id"], description=f"a{i}", occurred_at=(base + timedelta(hours=i)).isoformat())
    build.activity(contact_id=contact["id"], description="future", occurred_at="2026-12-10T09:00:00Z")
    build.move(deal["id"], "qualified")  # noon on Dec 3, the newest
    recent = client.get("/api/dashboard").json()["recent"]
    assert len(recent) == 10
    assert recent[0]["kind"] == "stage_change"
    assert (recent[0]["from_stage"], recent[0]["to_stage"], recent[0]["on"]) == (
        "new", "qualified", {"id": deal["id"], "name": deal["name"]},
    )
    assert [r["description"] for r in recent[1:]] == [f"a{i}" for i in range(11, 2, -1)]
    assert recent[1]["on_kind"] == "contact" and recent[1]["on"]["name"] == contact["name"]


def test_sample_dashboard_matches_the_data(sample_client, today):
    d = sample_client.get("/api/dashboard").json()
    assert d["open"]["count"] == 48
    assert sum(m["deals"] for m in d["months"]) == 50
    assert d["this_month"]["deals"] >= 1
    assert all(m["deals"] >= 2 for m in d["months"][:-1])
    assert d["funnel"][0]["count"] >= d["funnel"][-1]["count"] > 0
    assert len(d["recent"]) == 10
    assert sum(s["count"] for s in d["by_stage"]) == 48
    assert rules.OPEN_STAGES == tuple(s["stage"] for s in d["by_stage"])
