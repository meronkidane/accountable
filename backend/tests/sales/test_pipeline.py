"""PIPE-1, PIPE-6 and the late flag."""

from datetime import timedelta


def test_six_columns_and_the_30_day_window(client, build, today):  # PIPE-1
    org = build.org()
    c = build.contact(org["id"])
    edge = (today - timedelta(days=30)).isoformat()
    past_edge = (today - timedelta(days=31)).isoformat()
    build.deal(org["id"], c["id"], name="Won on edge", stage="won", close_date=edge)
    build.deal(org["id"], c["id"], name="Won too old", stage="won", close_date=past_edge)
    build.deal(org["id"], c["id"], name="Lost today", stage="lost", lost_reason="price", close_date=today.isoformat())
    build.deal(org["id"], c["id"], name="Lost too old", stage="lost", lost_reason="price", close_date=past_edge)
    build.deal(org["id"], c["id"], name="Old open", stage="qualified", close_date="2025-01-01")
    board = client.get("/api/pipeline").json()
    assert board["today"] == today.isoformat()
    assert [col["stage"] for col in board["columns"]] == ["new", "qualified", "proposal", "negotiation", "won", "lost"]
    names = {col["stage"]: [c["name"] for c in col["cards"]] for col in board["columns"]}
    assert names["won"] == ["Won on edge"]
    assert names["lost"] == ["Lost today"]
    assert names["qualified"] == ["Old open"]
    assert board["columns"][1]["cards"][0]["is_late"] is True


def test_column_and_board_totals(client, build):  # PIPE-6
    org = build.org()
    c = build.contact(org["id"])
    build.deal(org["id"], c["id"], value=10_000, stage="new")
    build.deal(org["id"], c["id"], value=3_333, stage="new", probability=15)
    build.deal(org["id"], c["id"], value=20_000, stage="proposal")
    build.deal(org["id"], c["id"], value=50_000, stage="won", close_date="2026-12-01")
    board = client.get("/api/pipeline").json()
    cols = {col["stage"]: col for col in board["columns"]}
    assert (cols["new"]["count"], cols["new"]["value"], cols["new"]["expected"]) == (2, 13_333, 1_500)
    assert (cols["proposal"]["count"], cols["proposal"]["value"], cols["proposal"]["expected"]) == (1, 20_000, 10_000)
    assert (cols["won"]["count"], cols["won"]["value"], cols["won"]["expected"]) == (1, 50_000, None)
    assert (board["open_count"], board["open_value"], board["open_expected"]) == (3, 33_333, 11_500)


def test_sample_board(sample_client):
    board = sample_client.get("/api/pipeline").json()
    counts = {col["stage"]: col["count"] for col in board["columns"]}
    assert counts == {"new": 14, "qualified": 12, "proposal": 12, "negotiation": 10, "won": 6, "lost": 4}
    assert sum(c["is_late"] for col in board["columns"] for c in col["cards"]) == 6
