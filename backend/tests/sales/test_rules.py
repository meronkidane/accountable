"""STAGE-1, STAGE-8, ACT-5, positions, months, the funnel (DASH-5) and websites."""

from datetime import date

import pytest

from backend.sales import rules


def test_stage_order_and_usual_probabilities():  # STAGE-1
    assert [(s.key, s.name, s.probability) for s in rules.STAGES] == [
        ("new", "New", 10),
        ("qualified", "Qualified", 25),
        ("proposal", "Proposal", 50),
        ("negotiation", "Negotiation", 75),
        ("won", "Won", 100),
        ("lost", "Lost", 0),
    ]


def test_open_and_closed():
    assert rules.OPEN_STAGES == ("new", "qualified", "proposal", "negotiation")
    assert not rules.is_open("won") and not rules.is_open("lost")


def test_late_from_the_day_after():  # STAGE-8
    today = date(2026, 12, 3)
    assert not rules.is_late("proposal", date(2026, 12, 3), today)
    assert rules.is_late("proposal", date(2026, 12, 2), today)
    assert not rules.is_late("won", date(2026, 11, 1), today)
    assert not rules.is_late("lost", date(2026, 11, 1), today)


def test_follow_up_buckets():  # ACT-5
    today = date(2026, 12, 3)
    assert rules.follow_up_bucket(date(2026, 12, 2), today) == "overdue"
    assert rules.follow_up_bucket(today, today) == "today"
    assert rules.follow_up_bucket(date(2026, 12, 4), today) == "upcoming"


def test_closed_window_includes_both_edges():
    today = date(2026, 12, 3)
    assert rules.in_closed_window(date(2026, 11, 3), today)
    assert rules.in_closed_window(today, today)
    assert not rules.in_closed_window(date(2026, 11, 2), today)
    assert not rules.in_closed_window(date(2026, 12, 4), today)


def test_positions():
    assert rules.position_between(None, None) == 1000
    assert rules.position_between(None, 1000) == 0
    assert rules.position_between(1000, None) == 2000
    assert rules.position_between(1000, 2000) == 1500
    assert not rules.needs_renumber(1000, 1000.002)
    assert rules.needs_renumber(1000, 1000.0005)
    assert rules.renumbered(3) == [1000, 2000, 3000]


def test_expected_revenue_rounds_at_the_end():
    assert rules.expected_revenue([(10_001, 50), (10_001, 50)]) == 10_001
    assert rules.expected_revenue([(1, 50)]) == 1
    assert rules.expected_revenue([]) == 0


@pytest.mark.parametrize(
    ("today", "first", "last"),
    [
        (date(2026, 12, 3), date(2026, 1, 1), date(2026, 12, 1)),
        (date(2026, 1, 31), date(2025, 2, 1), date(2026, 1, 1)),
        (date(2027, 3, 31), date(2026, 4, 1), date(2027, 3, 1)),
    ],
)
def test_the_12_months(today, first, last):
    months = rules.last_12_months(today)
    assert len(months) == 12
    assert months[0] == first and months[-1] == last
    assert all(m.day == 1 for m in months)


def test_month_range_over_year_end():
    assert rules.month_range(date(2026, 12, 1)) == (date(2026, 12, 1), date(2027, 1, 1))
    assert rules.month_range(date(2027, 2, 1)) == (date(2027, 2, 1), date(2027, 3, 1))


def test_furthest_stage():
    assert rules.furthest_stage("proposal", ["new", "qualified", "qualified", "proposal"]) == "proposal"
    assert rules.furthest_stage("new", ["new", "negotiation", "negotiation", "new"]) == "negotiation"
    assert rules.furthest_stage("won", ["negotiation", "won"]) == "won"
    # Lost doesn't count, and a deal that was only ever Lost reaches New.
    assert rules.furthest_stage("lost", ["proposal", "lost"]) == "proposal"
    assert rules.furthest_stage("lost", []) == "new"


def test_funnel_values_and_shares():
    rows = rules.funnel([(100, "new"), (200, "proposal"), (300, "won")])
    assert [(r["stage"], r["value"], r["count"], r["share"]) for r in rows] == [
        ("new", 600, 3, None),
        ("qualified", 500, 2, 83),
        ("proposal", 500, 2, 100),
        ("negotiation", 300, 1, 60),
        ("won", 300, 1, 100),
    ]
    assert rules.funnel([])[1]["share"] == 0


def test_website_gets_https():
    assert rules.normalize_website("northfield.example") == "https://northfield.example"
    assert rules.normalize_website("http://a.example/x") == "http://a.example/x"
    assert rules.normalize_website("  ") is None
    with pytest.raises(ValueError):
        rules.normalize_website("javascript:alert(1)")
    with pytest.raises(ValueError):
        rules.normalize_website("ftp://files.example")
