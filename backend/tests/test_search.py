"""The top bar's search (N9, N10)."""

import pytest

SEARCH = "/api/search"


def search(api, text: str) -> dict:
    reply = api.get(SEARCH, params={"q": text})
    assert reply.status_code == 200
    return reply.json()


def names(group: list[dict]) -> list[str]:
    return [item["name"] for item in group]


def test_finds_any_part_of_a_name_in_any_case(api, make):
    make.organization("Harbor & Pine")
    make.organization("Pinewood Studio")
    make.organization("Northwind")

    assert names(search(api, "PINE")["organizations"]) == ["Harbor & Pine", "Pinewood Studio"]
    assert names(search(api, "or & p")["organizations"]) == ["Harbor & Pine"]


def test_case_is_ignored_beyond_a_to_z(api, make):
    make.organization("Éclair Bakery")

    assert names(search(api, "éCLAIR")["organizations"]) == ["Éclair Bakery"]


def test_each_kind_of_record_is_its_own_group(api, make):
    organization = make.organization("Atlas Freight")
    make.contact("Atlas Moreno", organization_id=organization)
    make.deal("Atlas renewal", organization_id=organization)

    found = search(api, "atlas")

    assert found["organizations"] == [{"id": organization, "name": "Atlas Freight"}]
    assert names(found["contacts"]) == ["Atlas Moreno"]
    assert names(found["deals"]) == ["Atlas renewal"]


def test_contacts_and_deals_carry_their_organization(api, make):
    harbor = make.organization("Harbor & Pine")
    northwind = make.organization("Northwind")
    make.contact("Lee Park", organization_id=harbor)
    make.contact("Lee Park", organization_id=northwind)
    make.contact("Lee Parker")
    make.deal("Annual support", organization_id=northwind)

    found = search(api, "lee")

    assert sorted((item["name"], item["organization_name"]) for item in found["contacts"]) == [
        ("Lee Park", "Harbor & Pine"),
        ("Lee Park", "Northwind"),
        ("Lee Parker", None),
    ]
    assert search(api, "annual")["deals"][0]["organization_name"] == "Northwind"


def test_each_group_is_sorted_by_name_and_shows_up_to_five(api, make):
    for letter in "GFEDCBA":
        make.organization(f"{letter} Supply")
        make.contact(f"{letter} Supply")
        make.deal(f"{letter} Supply")

    found = search(api, "supply")

    expected = [f"{letter} Supply" for letter in "ABCDE"]
    assert names(found["organizations"]) == expected
    assert names(found["contacts"]) == expected
    assert names(found["deals"]) == expected


@pytest.mark.parametrize(("text", "expected"), [("%", ["100% Growth"]), ("_", ["Fifty_fifty"])])
def test_wildcards_are_taken_literally(api, make, text, expected):
    for name in ("100% Growth", "Fifty_fifty", "Plain Name"):
        make.organization(name)

    assert names(search(api, text)["organizations"]) == expected


def test_backslash_is_taken_literally(api, make):
    make.organization("Back\\slash")
    make.organization("Plain Name")

    assert names(search(api, "\\")["organizations"]) == ["Back\\slash"]


def test_no_matches_gives_three_empty_groups(api, make):
    make.organization("Harbor & Pine")

    assert search(api, "zebra") == {"organizations": [], "contacts": [], "deals": []}


def test_the_longest_text_allowed_is_one_hundred_characters(api):
    assert api.get(SEARCH, params={"q": "a" * 100}).status_code == 200


@pytest.mark.parametrize("params", [{}, {"q": ""}, {"q": "a" * 101}])
def test_text_must_be_one_to_one_hundred_characters(api, params):
    reply = api.get(SEARCH, params=params)

    assert reply.status_code == 422
    assert "q" in reply.json()["fields"]
