"""TABLE-1 to TABLE-3: search, sort and paging in the database."""

import pytest

from backend.core.listing import like_pattern


def names(r):
    return [i["name"] for i in r.json()["items"]]


@pytest.fixture
def orgs(build):
    for name, industry, website in [
        ("alpha Freight", "Logistics", "alpha.example"),
        ("Beta 100% Co", "Retail", None),
        ("gamma_works", "Retail", "gamma.example"),
        ("Delta", None, "delta.example"),
    ]:
        build.org(name, industry=industry, website=website)


def test_search_matches_any_part_ignoring_case(client, orgs):
    assert names(client.get("/api/organizations?q=FREIGHT")) == ["alpha Freight"]
    assert names(client.get("/api/organizations?q=retail")) == ["Beta 100% Co", "gamma_works"]
    assert names(client.get("/api/organizations?q=delta.ex")) == ["Delta"]


def test_percent_and_underscore_are_plain_characters(client, orgs):
    assert names(client.get("/api/organizations", params={"q": "%"})) == ["Beta 100% Co"]
    assert names(client.get("/api/organizations", params={"q": "_"})) == ["gamma_works"]
    assert like_pattern("a%b_c") == "%a\\%b\\_c%"


@pytest.mark.parametrize("sort", ["name", "industry", "website", "contacts", "open_deals", "open_value"])
def test_every_sort_in_both_orders(client, orgs, sort):
    up = client.get(f"/api/organizations?sort={sort}&order=asc").json()["items"]
    down = client.get(f"/api/organizations?sort={sort}&order=desc").json()["items"]
    assert [i["id"] for i in up] == [i["id"] for i in reversed(down)]


def test_name_sort_ignores_case(client, orgs):
    assert names(client.get("/api/organizations?sort=name")) == ["alpha Freight", "Beta 100% Co", "Delta", "gamma_works"]


def test_paging_and_totals(client, build):
    for i in range(120):
        build.org(f"Org {i:03d}")
    first = client.get("/api/organizations").json()
    assert (first["total"], first["page"], first["page_size"], len(first["items"])) == (120, 1, 50, 50)
    third = client.get("/api/organizations?page=3").json()
    assert len(third["items"]) == 20 and third["items"][0]["name"] == "Org 100"
    assert len(client.get("/api/organizations?page_size=100").json()["items"]) == 100
    assert client.get("/api/organizations?page_size=101").status_code == 422
    assert client.get("/api/organizations?page=0").status_code == 422
