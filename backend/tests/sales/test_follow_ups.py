"""DASH-6: open follow-ups in dashboard order, with counts."""

from datetime import timedelta


def test_order_counts_and_paging(client, build, today):
    org = build.org()
    c = build.contact(org["id"])
    d = lambda n: (today + timedelta(days=n)).isoformat()  # noqa: E731
    made = {}
    for label, due, occurred in [
        ("upcoming far", d(9), "2026-11-01T09:00:00Z"),
        ("today late", d(0), "2026-11-02T09:00:00Z"),
        ("overdue recent", d(-1), "2026-11-01T09:00:00Z"),
        ("today early", d(0), "2026-11-01T09:00:00Z"),
        ("upcoming near", d(2), "2026-11-01T09:00:00Z"),
        ("overdue oldest", d(-10), "2026-11-01T09:00:00Z"),
    ]:
        made[label] = build.activity(contact_id=c["id"], description=label, follow_up_date=due, occurred_at=occurred)
    build.activity(contact_id=c["id"], description="done", follow_up_date=d(-3), done=True)
    build.activity(contact_id=c["id"], description="no follow-up")

    body = client.get("/api/follow-ups").json()
    assert [i["description"] for i in body["items"]] == [
        "overdue oldest", "overdue recent", "today early", "today late", "upcoming near", "upcoming far",
    ]
    assert [i["bucket"] for i in body["items"]] == ["overdue", "overdue", "today", "today", "upcoming", "upcoming"]
    assert body["counts"] == {"overdue": 2, "today": 2, "upcoming": 2, "total": 6}
    assert body["items"][0]["on_kind"] == "contact"
    assert body["items"][0]["organization"] == {"id": org["id"], "name": org["name"]}

    page = client.get("/api/follow-ups?offset=2&limit=2").json()
    assert [i["description"] for i in page["items"]] == ["today early", "today late"]

    client.patch(f"/api/activities/{made['overdue oldest']['id']}", json={"done": True})
    assert client.get("/api/follow-ups").json()["counts"]["overdue"] == 1


def test_on_a_deal(client, build, today):
    org, contact, (deal,) = build.setup()
    build.activity(deal_id=deal["id"], follow_up_date=today.isoformat())
    item = client.get("/api/follow-ups").json()["items"][0]
    assert (item["on_kind"], item["on"]["name"], item["organization"]["name"]) == ("deal", deal["name"], org["name"])


def test_sample_counts(sample_client):
    body = sample_client.get("/api/follow-ups").json()
    assert body["counts"] == {"overdue": 6, "today": 3, "upcoming": 16, "total": 25}
    assert len(body["items"]) == 20
