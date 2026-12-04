"""DEAL-1, DEAL-3, DEAL-4 over the API."""

from datetime import timedelta


def test_crud(client, build, today):
    org, contact, (deal,) = build.setup()
    assert deal["organization"]["id"] == org["id"] and deal["contact"]["id"] == contact["id"]
    assert deal["expected_revenue"] == 1000
    r = client.patch(f"/api/deals/{deal['id']}", json={"name": "Renamed", "value": 25_000})
    assert r.json()["deal"]["name"] == "Renamed" and r.json()["deal"]["value"] == 25_000
    assert client.get(f"/api/deals/{deal['id']}").json()["name"] == "Renamed"
    assert client.delete(f"/api/deals/{deal['id']}").status_code == 204
    assert client.get(f"/api/deals/{deal['id']}").status_code == 404


def test_main_contact_must_be_from_the_organization(client, build):  # DEAL-3
    org = build.org("Northfield Freight")
    other = build.org("Other Co")
    stranger = build.contact(other["id"], "Stranger")
    r = client.post(
        "/api/deals",
        json={"name": "X", "organization_id": org["id"], "contact_id": stranger["id"], "value": 1, "close_date": "2027-01-01"},
    )
    assert r.status_code == 422
    assert r.json()["errors"] == {"contact_id": "Choose a main contact from Northfield Freight."}
    own = build.contact(org["id"])
    deal = build.deal(org["id"], own["id"])
    r = client.patch(f"/api/deals/{deal['id']}", json={"organization_id": other["id"]})
    assert r.json()["errors"] == {"contact_id": "Choose a main contact from Other Co."}
    r = client.patch(f"/api/deals/{deal['id']}", json={"organization_id": other["id"], "contact_id": stranger["id"]})
    assert r.status_code == 200 and r.json()["deal"]["organization"]["name"] == "Other Co"


def test_new_deals_start_at_the_stages_probability_and_on_top(client, build):
    org, contact, deals = build.setup(deals=3, stage="proposal")
    assert all(d["probability"] == 50 for d in deals)
    column = client.get("/api/pipeline").json()["columns"][2]["cards"]
    assert [c["name"] for c in column] == ["Deal 3", "Deal 2", "Deal 1"]
    hand = build.deal(org["id"], contact["id"], name="Hand", stage="proposal", probability=65)
    assert hand["probability"] == 65
    won = build.deal(org["id"], contact["id"], name="W", stage="won", probability=40)
    assert won["probability"] == 100


def test_lost_needs_a_reason(client, build):
    org = build.org()
    c = build.contact(org["id"])
    body = {"name": "L", "organization_id": org["id"], "contact_id": c["id"], "value": 1, "close_date": "2026-12-01", "stage": "lost"}
    assert client.post("/api/deals", json=body).json()["errors"] == {"lost_reason": "Choose why the deal was lost."}
    assert client.post("/api/deals", json={**body, "lost_reason": "price"}).status_code == 201


def test_filters(client, build, today):  # DEAL-1
    org = build.org()
    c = build.contact(org["id"])
    build.deal(org["id"], c["id"], name="Open on time")
    build.deal(org["id"], c["id"], name="Open late", stage="negotiation", close_date=(today - timedelta(days=1)).isoformat())
    build.deal(org["id"], c["id"], name="Won old", stage="won", close_date="2026-01-01")
    build.deal(org["id"], c["id"], name="Lost", stage="lost", lost_reason="timing", close_date="2026-01-01")
    names = lambda f: [i["name"] for i in client.get(f"/api/deals?filter={f}").json()["items"]]  # noqa: E731
    assert names("all") == ["Lost", "Open late", "Open on time", "Won old"]
    assert names("open") == ["Open late", "Open on time"]
    assert names("late") == ["Open late"]
    assert names("won") == ["Won old"]
    late = client.get("/api/deals?filter=late").json()["items"][0]
    assert late["is_late"] is True
    assert client.get("/api/deals?filter=closed").status_code == 422


def test_sort_by_stage_in_stage_order(client, build):
    org = build.org()
    c = build.contact(org["id"])
    for stage in ["won", "new", "negotiation", "proposal"]:
        build.deal(org["id"], c["id"], name=stage, stage=stage, close_date="2026-12-01")
    stages = lambda o: [i["stage"] for i in client.get(f"/api/deals?sort=stage&order={o}").json()["items"]]  # noqa: E731
    assert stages("asc") == ["new", "proposal", "negotiation", "won"]
    assert stages("desc") == ["won", "negotiation", "proposal", "new"]
    for sort in ["name", "organization", "contact", "value", "probability", "close_date"]:
        assert client.get(f"/api/deals?sort={sort}&order=desc").status_code == 200


def test_search_by_name_organization_or_contact(client, build):
    org = build.org("Harbor Co")
    c = build.contact(org["id"], "Priya")
    build.deal(org["id"], c["id"], name="Renewal")
    assert client.get("/api/deals?q=harbor").json()["total"] == 1
    assert client.get("/api/deals?q=PRIYA").json()["total"] == 1
    assert client.get("/api/deals?q=nothing").json()["total"] == 0


def test_deleting_deletes_activities_and_stage_changes(client, build):  # DEAL-4
    org, contact, (deal,) = build.setup()
    build.activity(deal_id=deal["id"])
    build.move(deal["id"], "qualified")
    build.move(deal["id"], "proposal")
    check = client.get(f"/api/deals/{deal['id']}/delete-check").json()
    assert (check["can_delete"], check["activities"], check["stage_changes"]) == (True, 1, 2)
    client.delete(f"/api/deals/{deal['id']}")
    assert client.get(f"/api/contacts/{contact['id']}/timeline").json()["total"] == 0
