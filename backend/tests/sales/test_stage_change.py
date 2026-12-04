"""STAGE-2, STAGE-4 to STAGE-7, through PATCH and through move: the one function both use."""

import pytest


def by_patch(client, deal_id, stage, lost_reason=None):
    body = {"stage": stage}
    if lost_reason:
        body["lost_reason"] = lost_reason
    return client.patch(f"/api/deals/{deal_id}", json=body)


def by_move(client, deal_id, stage, lost_reason=None):
    return client.post(f"/api/deals/{deal_id}/move", json={"stage": stage, "lost_reason": lost_reason})


@pytest.fixture(params=[by_patch, by_move], ids=["patch", "move"])
def change(request, client):
    return lambda deal_id, stage, lost_reason=None: request.param(client, deal_id, stage, lost_reason)


def test_a_stage_change_is_recorded_and_probability_resets(client, build, change):
    org, contact, (deal,) = build.setup()
    client.patch(f"/api/deals/{deal['id']}", json={"probability": 33})
    assert client.get(f"/api/deals/{deal['id']}").json()["probability"] == 33  # kept until the stage changes
    r = change(deal["id"], "proposal")
    assert r.status_code == 200
    assert r.json()["deal"]["probability"] == 50
    entries = client.get(f"/api/deals/{deal['id']}/timeline").json()["items"]
    assert [(e["from_stage"], e["to_stage"]) for e in entries] == [("new", "proposal")]


def test_won_and_lost_set_today_and_fixed_probability(client, build, change, today):  # STAGE-4
    org, contact, (a, b) = build.setup(deals=2)
    won = change(a["id"], "won").json()["deal"]
    assert (won["close_date"], won["probability"]) == (today.isoformat(), 100)
    lost = change(b["id"], "lost", "competitor").json()["deal"]
    assert (lost["close_date"], lost["probability"], lost["lost_reason"]) == (today.isoformat(), 0, "competitor")
    # the date can still be edited
    r = client.patch(f"/api/deals/{a['id']}", json={"close_date": "2026-11-30"})
    assert r.json()["deal"]["close_date"] == "2026-11-30"
    # probability can't be set by hand on a closed deal
    r = client.patch(f"/api/deals/{a['id']}", json={"probability": 40})
    assert r.json()["deal"]["probability"] == 100


def test_lost_without_a_reason_is_refused(client, build, change):  # STAGE-5
    org, contact, (deal,) = build.setup()
    r = change(deal["id"], "lost")
    assert r.status_code == 422
    assert r.json()["errors"] == {"lost_reason": "Choose why the deal was lost."}
    after = client.get(f"/api/deals/{deal['id']}").json()
    assert after["stage"] == "new"
    assert client.get(f"/api/deals/{deal['id']}/timeline").json()["total"] == 0


def test_won_makes_the_main_contact_a_customer(client, build, change):  # STAGE-6
    org, contact, (a, b) = build.setup(deals=2)
    r = change(a["id"], "won")
    assert r.json()["new_customer"] == {"id": contact["id"], "name": contact["name"]}
    assert client.get(f"/api/contacts/{contact['id']}").json()["status"] == "customer"
    assert change(b["id"], "won").json()["new_customer"] is None  # already a customer


def test_reopening(client, build, change, today):  # STAGE-7
    org, contact, (deal,) = build.setup()
    change(deal["id"], "lost", "price")
    client.patch(f"/api/deals/{deal['id']}", json={"close_date": "2026-11-20"})
    reopened = change(deal["id"], "qualified").json()["deal"]
    assert reopened["lost_reason"] is None
    assert reopened["probability"] == 25
    assert reopened["close_date"] == "2026-11-20"
    assert reopened["is_late"] is True

    change(deal["id"], "won")
    change(deal["id"], "negotiation")
    assert client.get(f"/api/contacts/{contact['id']}").json()["status"] == "customer"
    assert client.get(f"/api/deals/{deal['id']}").json()["probability"] == 75


def test_edit_form_stage_change_goes_to_the_top(client, build):
    org, contact, deals = build.setup(deals=3, stage="qualified")
    target = deals[0]["id"]  # bottom of the column
    client.patch(f"/api/deals/{target}", json={"stage": "proposal"})
    build.deal(org["id"], contact["id"], name="Later", stage="proposal")
    client.patch(f"/api/deals/{deals[1]['id']}", json={"stage": "proposal"})
    column = next(c for c in client.get("/api/pipeline").json()["columns"] if c["stage"] == "proposal")
    assert [c["name"] for c in column["cards"]] == ["Deal 2", "Later", "Deal 1"]


def test_won_to_lost_in_the_edit_form_gets_today(client, build, today):  # STAGE-4, through the edit form
    org, contact, (deal,) = build.setup()
    build.move(deal["id"], "won")
    client.patch(f"/api/deals/{deal['id']}", json={"close_date": "2026-11-02"})
    # The edit form sends every field back, its close date unchanged.
    r = client.patch(
        f"/api/deals/{deal['id']}", json={"stage": "lost", "lost_reason": "price", "close_date": "2026-11-02"}
    )
    assert r.json()["deal"]["close_date"] == today.isoformat()
    # Lost back to Won, the same way.
    client.patch(f"/api/deals/{deal['id']}", json={"close_date": "2026-11-02"})
    r = client.patch(f"/api/deals/{deal['id']}", json={"stage": "won", "close_date": "2026-11-02"})
    assert r.json()["deal"]["close_date"] == today.isoformat()


def test_a_close_date_chosen_with_the_stage_change_is_kept(client, build):  # STAGE-4: the date can be edited
    org, contact, (deal,) = build.setup()
    r = client.patch(f"/api/deals/{deal['id']}", json={"stage": "won", "close_date": "2026-11-25"})
    assert r.json()["deal"]["close_date"] == "2026-11-25"
