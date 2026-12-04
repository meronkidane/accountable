"""The 404, 409 and 422 shapes of 3.5."""


def test_404(client):
    r = client.get("/api/deals/999")
    assert r.status_code == 404
    assert r.json() == {"detail": "That deal doesn't exist. It may have been deleted."}


def test_409_has_blockers(client, build):
    org, contact, (deal,) = build.setup()
    r = client.delete(f"/api/organizations/{org['id']}")
    assert r.status_code == 409
    body = r.json()
    assert "detail" in body
    assert {"kind": "contact", "id": contact["id"], "name": contact["name"]} in body["blockers"]
    assert {"kind": "deal", "id": deal["id"], "name": deal["name"]} in body["blockers"]


def test_422_has_errors_by_field_in_plain_words(client):
    r = client.post("/api/organizations", json={"name": "", "website": "ftp://x.example"})
    assert r.status_code == 422
    body = r.json()
    assert body["errors"] == {
        "name": "Enter a name.",
        "website": "Enter a website address such as https://example.com.",
    }
    assert body["detail"] == "Enter a name."


def test_422_messages_for_numbers_and_choices(client, build):
    org = build.org()
    contact = build.contact(org["id"])
    r = client.post(
        "/api/deals",
        json={"name": "X", "organization_id": org["id"], "contact_id": contact["id"], "value": -5,
              "probability": 120, "close_date": "soon", "stage": "maybe"},
    )
    errors = r.json()["errors"]
    assert errors["value"] == "Value must be between $0 and $100,000,000."
    assert errors["probability"] == "Probability must be between 0% and 100%."
    assert errors["close_date"] == "Enter a close date as a date."
    assert errors["stage"] == "Choose a stage."
