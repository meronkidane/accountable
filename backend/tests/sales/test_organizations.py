"""ORG-1 to ORG-3 and DEL-3, over the API."""


def test_create_get_update_delete(client, build):
    org = build.org("Northfield Freight", website="northfield.example", industry="Logistics", notes="Hi")
    assert org["website"] == "https://northfield.example"
    got = client.get(f"/api/organizations/{org['id']}").json()
    assert (got["name"], got["industry"], got["notes"]) == ("Northfield Freight", "Logistics", "Hi")
    r = client.patch(f"/api/organizations/{org['id']}", json={"name": "Northfield Freight Ltd", "website": ""})
    assert r.status_code == 200
    assert r.json()["name"] == "Northfield Freight Ltd" and r.json()["website"] is None
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert client.get(f"/api/organizations/{org['id']}").status_code == 404


def test_validation(client):
    r = client.post("/api/organizations", json={"name": "x" * 201})
    assert r.json()["errors"]["name"] == "Name must be 200 characters or fewer."
    assert client.post("/api/organizations", json={}).json()["errors"]["name"] == "Enter a name."
    assert client.patch("/api/organizations/9", json={"name": "A"}).status_code == 404


def test_counts_and_open_value_in_the_table(client, build):  # ORG-1
    org = build.org()
    c1 = build.contact(org["id"], "A")
    build.contact(org["id"], "B")
    build.deal(org["id"], c1["id"], value=1000)
    build.deal(org["id"], c1["id"], value=2500, stage="proposal")
    build.deal(org["id"], c1["id"], value=9000, stage="won", close_date="2026-12-01")
    row = client.get("/api/organizations").json()["items"][0]
    assert (row["contacts"], row["open_deals"], row["open_value"]) == (2, 2, 3500)


def test_page_with_contacts_deals_and_totals(client, build):  # ORG-2
    org = build.org()
    c = build.contact(org["id"], "Zed", job_title="CFO")
    build.contact(org["id"], "amy")
    build.deal(org["id"], c["id"], name="Late open", close_date="2026-11-01")
    build.deal(org["id"], c["id"], name="Later open", close_date="2027-02-01")
    build.deal(org["id"], c["id"], name="Old win", value=4000, stage="won", close_date="2026-06-01")
    build.deal(org["id"], c["id"], name="New win", value=6000, stage="won", close_date="2026-11-20")
    page = client.get(f"/api/organizations/{org['id']}").json()
    assert [p["name"] for p in page["contacts"]] == ["amy", "Zed"]
    assert [d["name"] for d in page["deals"]] == ["Late open", "Later open", "New win", "Old win"]
    assert page["deals"][0]["is_late"] is True
    assert (page["open_deals"], page["open_value"], page["won_value"]) == (2, 20_000, 10_000)


def test_delete_check_and_blocked_delete(client, build):  # ORG-3, DEL-3
    org, contact, (deal,) = build.setup()
    check = client.get(f"/api/organizations/{org['id']}/delete-check").json()
    assert check["can_delete"] is False
    assert [b["kind"] for b in check["blockers"]] == ["contact", "deal"]
    r = client.delete(f"/api/organizations/{org['id']}")
    assert r.status_code == 409
    assert r.json()["blockers"] == check["blockers"]
    empty = build.org("Empty Co")
    assert client.get(f"/api/organizations/{empty['id']}/delete-check").json() == {
        "can_delete": True, "name": "Empty Co", "activities": 0, "stage_changes": 0, "blockers": [],
    }


def test_blockers_sort_without_regard_to_case(client, build):  # spec 3.2
    org = build.org()
    for name in ("bravo", "Alpha", "charlie"):
        build.contact(org["id"], name=name)
    check = client.get(f"/api/organizations/{org['id']}/delete-check").json()
    assert [b["name"] for b in check["blockers"]] == ["Alpha", "bravo", "charlie"]
