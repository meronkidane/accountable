"""REC-6: created_at and updated_at on every kind of record."""

import time
from datetime import UTC, datetime

from sqlalchemy import select

from backend.sales.tables import stage_changes


def test_timestamps(client, build, monkeypatch):
    clock = iter(datetime(2026, 12, 3, 9, m, tzinfo=UTC) for m in range(60))
    monkeypatch.setattr("backend.core.records.now", lambda: next(clock))

    org, contact, (deal,) = build.setup()
    act = build.activity(contact_id=contact["id"])
    for path, body in [
        (f"/api/organizations/{org['id']}", {"notes": "x"}),
        (f"/api/contacts/{contact['id']}", {"job_title": "CFO"}),
        (f"/api/deals/{deal['id']}", {"value": 5}),
    ]:
        before = client.get(path).json()
        time.sleep(0)
        after = client.patch(path, json=body).json()
        after = after.get("deal", after)
        assert after["created_at"] == before["created_at"]
        assert after["updated_at"] > before["updated_at"]
    changed = client.patch(f"/api/activities/{act['id']}", json={"description": "y"}).json()
    assert changed["created_at"] == act["created_at"] and changed["updated_at"] > act["updated_at"]

    build.move(deal["id"], "proposal")
    with client.app_state.engine.connect() as conn:
        row = conn.execute(select(stage_changes)).mappings().one()
    assert row["created_at"] and row["updated_at"]
