"""The database's own rules (3.2): foreign keys, the main contact's organization, and checks."""

from datetime import UTC, date, datetime

import pytest
from sqlalchemy import delete, insert, select, update
from sqlalchemy.exc import IntegrityError

from backend.core.db import make_engine, metadata
from backend.sales.tables import activities, contacts, deals, organizations, stage_changes

T = datetime(2026, 12, 3, 12, tzinfo=UTC)
STAMP = {"created_at": T, "updated_at": T}


@pytest.fixture
def engine(tmp_path):
    engine = make_engine(tmp_path / "t.db")
    metadata.create_all(engine)
    with engine.begin() as conn:
        conn.execute(insert(organizations), [{"id": 1, "name": "A", **STAMP}, {"id": 2, "name": "B", **STAMP}])
        conn.execute(
            insert(contacts),
            [
                {"id": 1, "name": "Ann", "organization_id": 1, "status": "lead", **STAMP},
                {"id": 2, "name": "Bob", "organization_id": 2, "status": "lead", **STAMP},
            ],
        )
    yield engine
    engine.dispose()


def deal(**extra):
    return {
        "name": "D",
        "organization_id": 1,
        "contact_id": 1,
        "stage": "new",
        "value": 100,
        "probability": 10,
        "close_date": date(2026, 12, 31),
        "position": 1000.0,
        **STAMP,
        **extra,
    }


def fails(engine, statement, rows=None):
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.execute(statement, rows) if rows is not None else conn.execute(statement)


def test_foreign_keys_are_on(engine):
    fails(engine, insert(contacts), {"name": "X", "organization_id": 99, "status": "lead", **STAMP})


def test_main_contact_must_be_from_the_deals_organization(engine):
    fails(engine, insert(deals), deal(contact_id=2))
    with engine.begin() as conn:
        conn.execute(insert(deals), deal())


def test_contact_cannot_change_organization_while_main_contact(engine):
    with engine.begin() as conn:
        conn.execute(insert(deals), deal())
    fails(engine, update(contacts).where(contacts.c.id == 1).values(organization_id=2))


def test_activity_on_exactly_one_of_contact_and_deal(engine):
    with engine.begin() as conn:
        deal_id = conn.execute(insert(deals), deal()).inserted_primary_key[0]
    base = {"type": "note", "description": "x", "occurred_at": T, **STAMP}
    fails(engine, insert(activities), {**base, "contact_id": 1, "deal_id": deal_id})
    fails(engine, insert(activities), {**base})
    with engine.begin() as conn:
        conn.execute(insert(activities), {**base, "contact_id": 1})
        conn.execute(insert(activities), {**base, "deal_id": deal_id})


def test_done_needs_a_follow_up_date(engine):
    base = {"type": "note", "description": "x", "occurred_at": T, "contact_id": 1, **STAMP}
    fails(engine, insert(activities), {**base, "done": True})
    with engine.begin() as conn:
        conn.execute(insert(activities), {**base, "done": True, "follow_up_date": date(2026, 12, 1)})


def test_lost_reason_only_when_lost(engine):
    fails(engine, insert(deals), deal(stage="lost", probability=0))
    fails(engine, insert(deals), deal(lost_reason="price"))
    with engine.begin() as conn:
        conn.execute(insert(deals), deal(stage="lost", probability=0, lost_reason="price"))


def test_value_and_probability_ranges(engine):
    fails(engine, insert(deals), deal(value=-1))
    fails(engine, insert(deals), deal(probability=101))
    fails(engine, insert(deals), deal(stage="closed"))


def test_activities_and_stage_changes_go_with_their_deal_or_contact(engine):
    with engine.begin() as conn:
        deal_id = conn.execute(insert(deals), deal()).inserted_primary_key[0]
        conn.execute(insert(contacts), {"id": 3, "name": "Cy", "organization_id": 1, "status": "lead", **STAMP})
        base = {"type": "note", "description": "x", "occurred_at": T, **STAMP}
        conn.execute(insert(activities), {**base, "deal_id": deal_id})
        conn.execute(insert(activities), {**base, "contact_id": 3})
        conn.execute(
            insert(stage_changes),
            {"deal_id": deal_id, "from_stage": "new", "to_stage": "qualified", "changed_at": T, **STAMP},
        )
        conn.execute(delete(deals).where(deals.c.id == deal_id))
        conn.execute(delete(contacts).where(contacts.c.id == 3))
        assert conn.execute(select(activities)).all() == []
        assert conn.execute(select(stage_changes)).all() == []


def test_organizations_with_contacts_cannot_be_deleted(engine):
    fails(engine, delete(organizations).where(organizations.c.id == 1))


def test_contact_on_a_deal_cannot_be_deleted(engine):
    with engine.begin() as conn:
        conn.execute(insert(deals), deal())
    fails(engine, delete(contacts).where(contacts.c.id == 1))
