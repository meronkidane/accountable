"""Fixtures: an app on a temporary database, an httpx client, small data builders and a fixed today."""

from collections.abc import Iterator
from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient

TODAY = "2026-12-03"


@pytest.fixture(autouse=True)
def fixed_env(tmp_path, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "test.db"))
    monkeypatch.setenv("ACCOUNTABLE_TODAY", TODAY)
    monkeypatch.delenv("ACCOUNTABLE_TEST_MODE", raising=False)


@pytest.fixture
def today() -> date:
    return date.fromisoformat(TODAY)


def _client(dataset: str) -> Iterator[TestClient]:
    from backend.main import create_app
    from backend.seed import reset

    app = create_app()
    if dataset != "sample":
        reset(app.state.engine, dataset)
    with TestClient(app) as client:
        client.app_state = app.state  # type: ignore[attr-defined]
        yield client
    app.state.engine.dispose()


@pytest.fixture
def client() -> Iterator[TestClient]:
    """An app on an empty database."""
    yield from _client("empty")


@pytest.fixture
def sample_client() -> Iterator[TestClient]:
    """An app on a new database, seeded with the sample data."""
    yield from _client("sample")


class Builder:
    """Small data builders over the API."""

    def __init__(self, client: TestClient, today: date):
        self.c = client
        self.today = today

    def org(self, name="Northfield Freight", **extra) -> dict:
        r = self.c.post("/api/organizations", json={"name": name, **extra})
        assert r.status_code == 201, r.text
        return r.json()

    def contact(self, org_id: int, name="Dana Whitfield", **extra) -> dict:
        r = self.c.post("/api/contacts", json={"name": name, "organization_id": org_id, **extra})
        assert r.status_code == 201, r.text
        return r.json()

    def deal(self, org_id: int, contact_id: int, name="Northfield renewal", **extra) -> dict:
        body = {
            "name": name,
            "organization_id": org_id,
            "contact_id": contact_id,
            "value": 10_000,
            "close_date": (self.today + timedelta(days=30)).isoformat(),
            **extra,
        }
        r = self.c.post("/api/deals", json=body)
        assert r.status_code == 201, r.text
        return r.json()["deal"]

    def setup(self, deals: int = 1, **deal_extra) -> tuple[dict, dict, list[dict]]:
        org = self.org()
        contact = self.contact(org["id"])
        made = [self.deal(org["id"], contact["id"], name=f"Deal {i + 1}", **deal_extra) for i in range(deals)]
        return org, contact, made

    def activity(self, **body) -> dict:
        body = {"type": "note", "description": "A note", **body}
        r = self.c.post("/api/activities", json=body)
        assert r.status_code == 201, r.text
        return r.json()

    def move(self, deal_id: int, stage: str, after_id=None, lost_reason=None):
        return self.c.post(
            f"/api/deals/{deal_id}/move", json={"stage": stage, "after_id": after_id, "lost_reason": lost_reason}
        )


@pytest.fixture
def build(client, today) -> Builder:
    return Builder(client, today)
