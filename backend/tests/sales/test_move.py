"""Positions on the board (3.3), and STAGE-3: reordering within a column adds no stage change."""


def column(client, stage):
    cols = client.get("/api/pipeline").json()["columns"]
    return [c["name"] for c in next(col for col in cols if col["stage"] == stage)["cards"]]


def ids(client, stage):
    cols = client.get("/api/pipeline").json()["columns"]
    return [c["id"] for c in next(col for col in cols if col["stage"] == stage)["cards"]]


def test_after_id_places_the_card(client, build):
    org, contact, deals = build.setup(deals=3)  # column: Deal 3, Deal 2, Deal 1
    mover = build.deal(org["id"], contact["id"], name="Mover", stage="proposal")
    ids_new = ids(client, "new")

    build.move(mover["id"], "new", after_id=None)
    assert column(client, "new") == ["Mover", "Deal 3", "Deal 2", "Deal 1"]
    build.move(mover["id"], "new", after_id=ids_new[0])
    assert column(client, "new") == ["Deal 3", "Mover", "Deal 2", "Deal 1"]
    build.move(mover["id"], "new", after_id=ids_new[-1])
    assert column(client, "new") == ["Deal 3", "Deal 2", "Deal 1", "Mover"]


def test_within_its_own_column_adds_no_stage_change(client, build):  # STAGE-3
    org, contact, deals = build.setup(deals=3)
    top = ids(client, "new")[0]
    r = build.move(top, "new", after_id=ids(client, "new")[-1])
    assert r.status_code == 200
    assert client.get(f"/api/deals/{top}/timeline").json()["total"] == 0
    assert column(client, "new") == ["Deal 2", "Deal 1", "Deal 3"]


def test_moving_to_another_column_adds_a_stage_change(client, build):
    org, contact, (deal,) = build.setup()
    build.move(deal["id"], "negotiation")
    entries = client.get(f"/api/deals/{deal['id']}/timeline").json()["items"]
    assert [(e["kind"], e["from_stage"], e["to_stage"]) for e in entries] == [("stage_change", "new", "negotiation")]


def test_positions_survive_a_reload(client, build):
    org, contact, deals = build.setup(deals=4)
    order = ids(client, "new")
    build.move(order[0], "new", after_id=order[2])
    expected = [order[1], order[2], order[0], order[3]]
    assert ids(client, "new") == expected
    assert ids(client, "new") == expected  # a second read, as after a refresh


def test_renumbering_when_gaps_get_small_keeps_the_order(client, build):
    org, contact, deals = build.setup(deals=3)
    a, b, c = ids(client, "new")
    # Keep putting a card between the first two, halving the gap each time.
    for i in range(40):
        mover = c if i % 2 == 0 else b
        anchor = ids(client, "new")[0]
        r = build.move(mover, "new", after_id=anchor)
        assert r.status_code == 200
    order = ids(client, "new")
    assert len(order) == 3 and order[0] == a
    build.move(a, "new", after_id=order[1])
    assert ids(client, "new") == [order[1], a, order[2]]


def test_after_id_from_another_column_is_refused(client, build):
    org, contact, (a, b) = build.setup(deals=2)
    build.move(b["id"], "proposal")
    r = build.move(a["id"], "qualified", after_id=b["id"])
    assert r.status_code == 422
    assert "after_id" in r.json()["errors"]
    assert client.get(f"/api/deals/{a['id']}").json()["stage"] == "new"
    assert build.move(a["id"], "new", after_id=a["id"]).status_code == 422
