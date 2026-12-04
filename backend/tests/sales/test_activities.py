"""REC-4, ACT-4 and the follow-up rule in 3.3."""


def test_log_edit_delete(client, build):
    org, contact, (deal,) = build.setup()
    a = build.activity(deal_id=deal["id"], type="call", description="Intro call", occurred_at="2026-12-01T15:15:00Z")
    assert (a["type"], a["deal_id"], a["contact_id"], a["done"]) == ("call", deal["id"], None, False)
    assert a["occurred_at"] == "2026-12-01T15:15:00Z"
    r = client.patch(f"/api/activities/{a['id']}", json={"description": "Better words", "type": "email"})
    assert (r.json()["description"], r.json()["type"]) == ("Better words", "email")
    assert client.delete(f"/api/activities/{a['id']}").status_code == 204
    assert client.delete(f"/api/activities/{a['id']}").status_code == 404


def test_occurred_at_defaults_to_now(build):
    org = build.org()
    c = build.contact(org["id"])
    assert build.activity(contact_id=c["id"])["occurred_at"] == "2026-12-03T12:00:00Z"


def test_exactly_one_of_contact_and_deal(client, build):
    org, contact, (deal,) = build.setup()
    both = client.post("/api/activities", json={"type": "note", "description": "x", "contact_id": contact["id"], "deal_id": deal["id"]})
    neither = client.post("/api/activities", json={"type": "note", "description": "x"})
    assert both.status_code == neither.status_code == 422
    assert client.post("/api/activities", json={"type": "note", "description": "x", "deal_id": 999}).status_code == 404


def test_validation(client, build):
    org = build.org()
    c = build.contact(org["id"])
    r = client.post("/api/activities", json={"type": "fax", "description": " ", "contact_id": c["id"]})
    assert r.json()["errors"] == {"type": "Choose a type.", "description": "Enter a description."}


def test_mark_done_and_not_done(client, build):  # ACT-4
    org = build.org()
    c = build.contact(org["id"])
    a = build.activity(contact_id=c["id"], follow_up_date="2026-12-08")
    assert client.patch(f"/api/activities/{a['id']}", json={"done": True}).json()["done"] is True
    assert client.patch(f"/api/activities/{a['id']}", json={"done": False}).json()["done"] is False
    plain = build.activity(contact_id=c["id"])
    r = client.patch(f"/api/activities/{plain['id']}", json={"done": True})
    assert r.status_code == 422 and "done" in r.json()["errors"]


def test_removing_the_follow_up_date_clears_done(client, build):
    org = build.org()
    c = build.contact(org["id"])
    a = build.activity(contact_id=c["id"], follow_up_date="2026-12-08", done=True)
    r = client.patch(f"/api/activities/{a['id']}", json={"follow_up_date": None})
    assert (r.json()["follow_up_date"], r.json()["done"]) == (None, False)
