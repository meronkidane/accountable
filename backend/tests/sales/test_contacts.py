"""CON-1, CON-4, CON-5 over the API."""


def test_crud_and_new_contacts_are_leads(client, build):
    org = build.org()
    c = build.contact(org["id"], email="dana@northfield.example", phone="(312) 555-0100", job_title="CFO")
    assert c["status"] == "lead"
    assert c["organization"] == {"id": org["id"], "name": org["name"]}
    r = client.patch(f"/api/contacts/{c['id']}", json={"status": "qualified", "email": ""})
    assert r.json()["status"] == "qualified" and r.json()["email"] is None
    assert client.delete(f"/api/contacts/{c['id']}").status_code == 204
    assert client.get(f"/api/contacts/{c['id']}").status_code == 404


def test_validation(client, build):
    org = build.org()
    r = client.post("/api/contacts", json={"name": "A", "organization_id": org["id"], "email": "not-an-email"})
    assert r.status_code == 422 and "email" in r.json()["errors"]
    r = client.post("/api/contacts", json={"name": "A", "organization_id": 999})
    assert r.json()["errors"] == {"organization_id": "Choose an organization."}


def test_status_and_organization_filters(client, build):  # CON-1
    a, b = build.org("A"), build.org("B")
    build.contact(a["id"], "Lead A")
    build.contact(a["id"], "Customer A", status="customer")
    build.contact(b["id"], "Customer B", status="customer")
    names = lambda q: [i["name"] for i in client.get(f"/api/contacts?{q}").json()["items"]]  # noqa: E731
    assert names("status=customer") == ["Customer A", "Customer B"]
    assert names(f"organization_id={a['id']}") == ["Customer A", "Lead A"]
    assert names("sort=status") == ["Lead A", "Customer A", "Customer B"]
    assert names("sort=organization&order=desc")[0] == "Customer B"
    assert names("q=b") == ["Customer B"]  # matches the organization's name too


def test_changing_organization_while_main_contact_is_refused(client, build):  # CON-5
    org, contact, (deal,) = build.setup()
    other = build.org("Other Co")
    r = client.patch(f"/api/contacts/{contact['id']}", json={"organization_id": other["id"]})
    assert r.status_code == 409
    assert r.json()["blockers"] == [{"kind": "deal", "id": deal["id"], "name": deal["name"]}]
    assert "main contact" in r.json()["detail"]
    free = build.contact(org["id"], "Free")
    assert client.patch(f"/api/contacts/{free['id']}", json={"organization_id": other["id"]}).status_code == 200


def test_delete_blocked_while_main_contact(client, build):  # CON-4
    org, contact, (deal,) = build.setup()
    check = client.get(f"/api/contacts/{contact['id']}/delete-check").json()
    assert check["can_delete"] is False and check["blockers"][0]["id"] == deal["id"]
    assert client.delete(f"/api/contacts/{contact['id']}").status_code == 409


def test_deleting_deletes_their_activities(client, build):
    org = build.org()
    c = build.contact(org["id"])
    act = build.activity(contact_id=c["id"])
    build.activity(contact_id=c["id"])
    assert client.get(f"/api/contacts/{c['id']}/delete-check").json()["activities"] == 2
    client.delete(f"/api/contacts/{c['id']}")
    assert client.patch(f"/api/activities/{act['id']}", json={"done": False}).status_code == 404


def test_blocking_deals_sort_without_regard_to_case(client, build):  # spec 3.2
    org, contact, _ = build.setup(deals=0)
    for name in ("bravo", "Alpha", "charlie"):
        build.deal(org["id"], contact["id"], name=name)
    check = client.get(f"/api/contacts/{contact['id']}/delete-check").json()
    assert [b["name"] for b in check["blockers"]] == ["Alpha", "bravo", "charlie"]
