"""ACT-2 and CON-3: timelines."""

from datetime import UTC, datetime, timedelta


def at(minutes: int) -> str:
    return (datetime(2026, 12, 1, 9, tzinfo=UTC) + timedelta(minutes=minutes)).isoformat().replace("+00:00", "Z")


def test_deal_timeline_newest_first_with_stage_changes(client, build):
    org, contact, (deal,) = build.setup()
    build.activity(deal_id=deal["id"], description="old", occurred_at=at(0))
    build.move(deal["id"], "proposal")  # at noon on the fixed today
    build.activity(deal_id=deal["id"], description="newer", occurred_at=at(60))
    items = client.get(f"/api/deals/{deal['id']}/timeline").json()["items"]
    assert [(i["kind"], i.get("description") or i["to_stage"]) for i in items] == [
        ("stage_change", "proposal"),
        ("activity", "newer"),
        ("activity", "old"),
    ]
    assert all(i["deal"] is None for i in items)


def test_fifty_at_a_time(client, build):
    org, contact, (deal,) = build.setup()
    for i in range(60):
        build.activity(deal_id=deal["id"], description=f"n{i}", occurred_at=at(i))
    first = client.get(f"/api/deals/{deal['id']}/timeline").json()
    assert (len(first["items"]), first["total"], first["limit"]) == (50, 60, 50)
    assert first["items"][0]["description"] == "n59"
    rest = client.get(f"/api/deals/{deal['id']}/timeline?offset=50").json()
    assert [i["description"] for i in rest["items"]] == [f"n{i}" for i in range(9, -1, -1)]


def test_contact_timeline_includes_their_deals(client, build):  # CON-3
    org, contact, (deal,) = build.setup()
    build.activity(contact_id=contact["id"], description="on contact", occurred_at=at(0))
    build.activity(deal_id=deal["id"], description="on deal", occurred_at=at(10))
    build.move(deal["id"], "qualified")
    items = client.get(f"/api/contacts/{contact['id']}/timeline").json()["items"]
    assert [(i["kind"], i["deal"]) for i in items] == [
        ("stage_change", {"id": deal["id"], "name": deal["name"]}),
        ("activity", {"id": deal["id"], "name": deal["name"]}),
        ("activity", None),
    ]


def test_contact_timeline_follows_a_deal_to_its_new_main_contact(client, build):
    org, first, (deal,) = build.setup()
    second = build.contact(org["id"], "Second")
    build.activity(deal_id=deal["id"], description="history")
    client.patch(f"/api/deals/{deal['id']}", json={"contact_id": second["id"]})
    assert client.get(f"/api/contacts/{first['id']}/timeline").json()["total"] == 0
    assert client.get(f"/api/contacts/{second['id']}/timeline").json()["items"][0]["description"] == "history"


def test_unknown_record(client):
    assert client.get("/api/deals/5/timeline").status_code == 404
    assert client.get("/api/contacts/5/timeline").status_code == 404
