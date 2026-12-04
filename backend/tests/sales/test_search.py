"""SRCH-1, SRCH-2."""


def test_finds_each_kind(client, build):
    org = build.org("Northfield Freight", website="nf.example", industry="Logistics")
    c = build.contact(org["id"], "Dana Whitfield", email="dana@nf.example")
    build.deal(org["id"], c["id"], name="Northfield renewal", value=12_500, stage="proposal")
    r = client.get("/api/search?q=north").json()
    assert r["organizations"]["items"] == [{"id": org["id"], "name": "Northfield Freight", "detail": "Logistics", "stage": None, "value": None}]
    assert r["deals"]["items"][0]["stage"] == "proposal" and r["deals"]["items"][0]["value"] == 12_500
    assert client.get("/api/search?q=nf.exa").json()["organizations"]["total"] == 1  # by website
    people = client.get("/api/search?q=dana@").json()["contacts"]  # by email
    assert people["items"][0]["detail"] == "Northfield Freight"


def test_five_of_each_with_totals(client, build):
    org = build.org("Acme")
    for i in range(7):
        build.contact(org["id"], f"Acme person {i}")
    r = client.get("/api/search?q=acme").json()
    assert len(r["contacts"]["items"]) == 5 and r["contacts"]["total"] == 7


def test_empty_query(client):
    r = client.get("/api/search?q=  ").json()
    assert r["organizations"]["total"] == r["contacts"]["total"] == r["deals"]["total"] == 0
