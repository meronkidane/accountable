"""Who added each record and who last changed it (U7 to U9)."""

import pytest
from conftest import DANA, SAM, signed_in

from accountable import auth, cli, db

ORGS = "/api/organizations"
CONTACTS = "/api/contacts"
DEALS = "/api/deals"
ACTIVITIES = "/api/activities"
AS_SAM = signed_in(SAM)


def names(record: dict) -> tuple[str | None, str | None]:
    return record["created_by_name"], record["updated_by_name"]


@pytest.fixture
def added(api) -> dict[str, dict]:
    """One of each kind of record, all added by Dana."""
    organization = api.post(ORGS, json={"name": "Harbor & Pine"}).json()
    contact = api.post(CONTACTS, json={"name": "Lee Park", "organization_id": organization["id"]}).json()
    deal = api.post(
        DEALS,
        json={
            "name": "Annual support",
            "organization_id": organization["id"],
            "main_contact_id": contact["id"],
            "value": 36000,
            "close_date": "2026-12-18",
        },
    ).json()
    activity = api.post(
        ACTIVITIES, json={"deal_id": deal["id"], "description": "Call back", "follow_up_date": "2026-11-02"}
    ).json()
    return {"organization": organization, "contact": contact, "deal": deal, "activity": activity}


def read(api, added: dict[str, dict], kind: str) -> dict:
    """The record as the app shows it now. An activity is read from its deal's timeline."""
    if kind != "activity":
        return api.get(f"/api/{plural(kind)}/{added[kind]['id']}").json()
    entries = api.get(f"{DEALS}/{added['deal']['id']}/timeline").json()["entries"]
    return next(entry for entry in entries if entry["kind"] == "activity")


def plural(kind: str) -> str:
    return {"organization": "organizations", "contact": "contacts", "deal": "deals", "activity": "activities"}[kind]


def test_a_new_record_hasnt_changed_since_it_was_added(api, added):
    for kind in added:
        record = read(api, added, kind)
        assert record["updated_at"] == record["created_at"], kind
        assert added[kind]["updated_at"] == added[kind]["created_at"], kind


def test_adding_sets_both_names(added):
    for kind, record in added.items():
        assert names(record) == ("Dana Reyes", "Dana Reyes"), kind
        assert record["created_at"] and record["updated_at"], kind


@pytest.mark.parametrize(
    "kind, change",
    [
        ("organization", {"industry": "Logistics"}),
        ("contact", {"job_title": "Buyer"}),
        ("deal", {"value": 40000}),
        ("activity", {"description": "Called back"}),
    ],
)
def test_editing_sets_only_the_last_changer(api, added, kind, change):
    record_id = added[kind]["id"]
    reply = api.patch(f"/api/{plural(kind)}/{record_id}", json=change, headers=AS_SAM)
    assert reply.status_code == 200
    assert names(reply.json()) == ("Dana Reyes", "Sam Carter")
    assert names(read(api, added, kind)) == ("Dana Reyes", "Sam Carter")


def test_the_lists_carry_the_names_too(api, added):
    api.patch(f"{CONTACTS}/{added['contact']['id']}", json={"phone": "555"}, headers=AS_SAM)
    assert names(api.get(ORGS).json()[0]) == ("Dana Reyes", "Dana Reyes")
    assert names(api.get(CONTACTS).json()[0]) == ("Dana Reyes", "Sam Carter")
    assert names(api.get(DEALS).json()[0]) == ("Dana Reyes", "Dana Reyes")


def test_moving_a_deal_to_won_changes_the_deal_and_its_new_customer(api, added):
    deal, contact = added["deal"]["id"], added["contact"]["id"]
    reply = api.post(f"{DEALS}/{deal}/move", json={"stage": "won"}, headers=AS_SAM)
    assert reply.json()["changes"]["new_customer"] == "Lee Park"
    assert names(reply.json()["deal"]) == ("Dana Reyes", "Sam Carter")
    assert names(api.get(f"{CONTACTS}/{contact}").json()) == ("Dana Reyes", "Sam Carter")


def test_winning_from_the_deal_form_changes_the_deal_and_its_new_customer(api, added):
    deal, contact = added["deal"]["id"], added["contact"]["id"]
    assert names(api.patch(f"{DEALS}/{deal}", json={"stage": "won"}, headers=AS_SAM).json()) == (
        "Dana Reyes",
        "Sam Carter",
    )
    assert names(api.get(f"{CONTACTS}/{contact}").json()) == ("Dana Reyes", "Sam Carter")


def test_adding_a_deal_straight_into_won_makes_the_adder_its_customers_last_changer(api, added):
    api.post(
        DEALS,
        json={
            "name": "Second deal",
            "organization_id": added["organization"]["id"],
            "main_contact_id": added["contact"]["id"],
            "stage": "won",
            "value": 100,
            "close_date": "2026-10-01",
        },
        headers=AS_SAM,
    )
    assert names(api.get(f"{CONTACTS}/{added['contact']['id']}").json()) == ("Dana Reyes", "Sam Carter")


def test_a_win_for_someone_already_a_customer_leaves_the_contact_alone(api, added):
    contact = added["contact"]["id"]
    api.patch(f"{CONTACTS}/{contact}", json={"status": "customer"})
    api.post(f"{DEALS}/{added['deal']['id']}/move", json={"stage": "won"}, headers=AS_SAM)
    assert names(api.get(f"{CONTACTS}/{contact}").json()) == ("Dana Reyes", "Dana Reyes")


def test_reordering_a_column_changes_nobody(api, added):
    deal = added["deal"]
    other = api.post(
        DEALS,
        json={
            "name": "Other",
            "organization_id": deal["organization_id"],
            "main_contact_id": deal["main_contact_id"],
            "value": 1,
            "close_date": "2026-12-18",
        },
    ).json()
    assert other["position"] < deal["position"]

    move = {"stage": "new", "before_deal_id": other["id"]}
    moved = api.post(f"{DEALS}/{deal['id']}/move", json=move, headers=AS_SAM).json()["deal"]

    assert moved["position"] < api.get(f"{DEALS}/{other['id']}").json()["position"]
    assert names(moved) == ("Dana Reyes", "Dana Reyes")
    assert moved["updated_at"] == deal["updated_at"]


def test_ticking_a_follow_up_done_changes_the_activity(api, added):
    activity = added["activity"]["id"]
    reply = api.patch(f"{ACTIVITIES}/{activity}", json={"follow_up_done": True}, headers=AS_SAM)
    assert names(reply.json()) == ("Dana Reyes", "Sam Carter")


def test_a_link_blanked_by_a_delete_changes_nobody(api, added):
    contact, deal = added["contact"]["id"], added["deal"]["id"]
    contact_before, deal_before = api.get(f"{CONTACTS}/{contact}").json(), api.get(f"{DEALS}/{deal}").json()

    assert api.delete(f"{ORGS}/{added['organization']['id']}", headers=AS_SAM).status_code == 204

    contact_after, deal_after = api.get(f"{CONTACTS}/{contact}").json(), api.get(f"{DEALS}/{deal}").json()
    assert contact_after["organization_id"] is None and deal_after["organization_id"] is None
    for before, after in ((contact_before, contact_after), (deal_before, deal_after)):
        assert names(after) == ("Dana Reyes", "Dana Reyes")
        assert after["updated_at"] == before["updated_at"]


def test_a_changed_display_name_shows_everywhere_after_that_persons_next_request(api, added):
    renamed = auth.Person(id=DANA.id, email=DANA.email, display_name="Dana Reyes-Park")
    assert names(api.get(ORGS).json()[0]) == ("Dana Reyes", "Dana Reyes")

    api.get("/api/meta", headers=signed_in(renamed))

    assert names(api.get(f"{ORGS}/{added['organization']['id']}", headers=AS_SAM).json()) == (
        "Dana Reyes-Park",
        "Dana Reyes-Park",
    )
    entries = api.get(f"{DEALS}/{added['deal']['id']}/timeline", headers=AS_SAM).json()["entries"]
    assert entries[0]["created_by_name"] == "Dana Reyes-Park"


def test_a_person_with_no_display_name_is_shown_by_email(api):
    nameless = auth.Person(id="6f1d2a52-3333-4d7e-9c43-0d1f5c1a0003", email="pat@example.com", display_name=None)
    reply = api.post(ORGS, json={"name": "Acme"}, headers=signed_in(nameless))
    assert names(reply.json()) == ("pat@example.com", "pat@example.com")


def test_someone_removed_keeps_their_name_on_what_they_added(api, added):
    # Removed in Supabase, Dana never signs in again. Nothing removes her from users.
    organization = api.get(f"{ORGS}/{added['organization']['id']}", headers=AS_SAM).json()
    assert names(organization) == ("Dana Reyes", "Dana Reyes")


def test_the_timeline_shows_who_added_each_activity_and_nobody_for_stage_changes(api, added):
    api.post(f"{DEALS}/{added['deal']['id']}/move", json={"stage": "qualified"}, headers=AS_SAM)
    for path in (
        f"{DEALS}/{added['deal']['id']}/timeline",
        f"{CONTACTS}/{added['contact']['id']}/timeline",
        f"{ORGS}/{added['organization']['id']}/timeline",
    ):
        entries = {entry["kind"]: entry for entry in api.get(path).json()["entries"]}
        assert names(entries["activity"]) == ("Dana Reyes", "Dana Reyes"), path
        assert names(entries["stage_change"]) == (None, None), path
        assert entries["stage_change"]["created_at"]


def test_the_dashboards_recent_activity_shows_who_added_it(api, added):
    recent = api.get("/api/dashboard").json()["recent"]
    assert [names(entry) for entry in recent if entry["kind"] == "activity"] == [("Dana Reyes", "Dana Reyes")]


def test_sample_records_name_nobody(api):
    with db.writing() as conn:
        cli.fill_sample(conn)
    deal = api.get(DEALS).json()[0]
    assert names(api.get(ORGS).json()[0]) == (None, None)
    assert names(api.get(CONTACTS).json()[0]) == (None, None)
    assert names(deal) == (None, None)
    entries = api.get(f"{DEALS}/{deal['id']}/timeline").json()["entries"]
    assert entries and all(names(entry) == (None, None) for entry in entries)
