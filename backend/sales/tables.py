"""The sales tables of spec 3.2, in SQLAlchemy Core."""

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    Float,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    String,
    Table,
    Text,
    UniqueConstraint,
    and_,
    func,
    or_,
)

from backend.core.db import UTCDateTime, metadata

STAGE_KEYS = ("new", "qualified", "proposal", "negotiation", "won", "lost")
STATUS_KEYS = ("lead", "qualified", "customer")
LOST_REASONS = ("price", "timing", "competitor", "no_decision", "other")
ACTIVITY_TYPES = ("note", "call", "email")


def _timestamps() -> list[Column]:
    return [
        Column("created_at", UTCDateTime, nullable=False),
        Column("updated_at", UTCDateTime, nullable=False),
    ]


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("website", String(500)),
    Column("industry", String(100)),
    Column("notes", Text),
    *_timestamps(),
)
organizations.append_constraint(CheckConstraint(func.length(organizations.c.name) >= 1, name="org_name_not_empty"))
Index("ix_organizations_name", func.lower(organizations.c.name))

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("email", String(320)),
    Column("phone", String(50)),
    Column("job_title", String(200)),
    Column(
        "organization_id",
        Integer,
        ForeignKey("organizations.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    ),
    Column("status", String(20), nullable=False, default="lead", index=True),
    *_timestamps(),
    UniqueConstraint("id", "organization_id", name="uq_contacts_id_organization"),
)
contacts.append_constraint(CheckConstraint(contacts.c.status.in_(STATUS_KEYS), name="contact_status"))
contacts.append_constraint(CheckConstraint(func.length(contacts.c.name) >= 1, name="contact_name_not_empty"))
Index("ix_contacts_name", func.lower(contacts.c.name))

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column(
        "organization_id",
        Integer,
        ForeignKey("organizations.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    ),
    Column("contact_id", Integer, nullable=False, index=True),
    Column("stage", String(20), nullable=False),
    Column("value", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date, nullable=False, index=True),
    Column("lost_reason", String(20)),
    Column("position", Float, nullable=False),
    *_timestamps(),
    # The main contact must be from the deal's organization, kept by the database itself.
    ForeignKeyConstraint(
        ["contact_id", "organization_id"],
        ["contacts.id", "contacts.organization_id"],
        ondelete="RESTRICT",
        name="fk_deals_contact_in_organization",
    ),
)
deals.append_constraint(CheckConstraint(deals.c.stage.in_(STAGE_KEYS), name="deal_stage"))
deals.append_constraint(CheckConstraint(and_(deals.c.value >= 0, deals.c.value <= 100_000_000), name="deal_value"))
deals.append_constraint(
    CheckConstraint(and_(deals.c.probability >= 0, deals.c.probability <= 100), name="deal_probability")
)
deals.append_constraint(
    CheckConstraint(
        or_(
            and_(deals.c.stage == "lost", deals.c.lost_reason.is_not(None), deals.c.lost_reason.in_(LOST_REASONS)),
            and_(deals.c.stage != "lost", deals.c.lost_reason.is_(None)),
        ),
        name="deal_lost_reason",
    )
)
deals.append_constraint(CheckConstraint(func.length(deals.c.name) >= 1, name="deal_name_not_empty"))
Index("ix_deals_stage_position", deals.c.stage, deals.c.position)
Index("ix_deals_name", func.lower(deals.c.name))

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String(10), nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="CASCADE"), index=True),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE"), index=True),
    Column("description", Text, nullable=False),
    Column("occurred_at", UTCDateTime, nullable=False, index=True),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, default=False),
    *_timestamps(),
)
activities.append_constraint(CheckConstraint(activities.c.type.in_(ACTIVITY_TYPES), name="activity_type"))
activities.append_constraint(
    CheckConstraint(
        or_(
            and_(activities.c.contact_id.is_not(None), activities.c.deal_id.is_(None)),
            and_(activities.c.contact_id.is_(None), activities.c.deal_id.is_not(None)),
        ),
        name="activity_on_contact_or_deal",
    )
)
activities.append_constraint(
    CheckConstraint(
        or_(activities.c.done.is_(False), activities.c.follow_up_date.is_not(None)), name="activity_done_needs_date"
    )
)
Index("ix_activities_done_follow_up", activities.c.done, activities.c.follow_up_date)

stage_changes = Table(
    "stage_changes",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE"), nullable=False, index=True),
    Column("from_stage", String(20), nullable=False),
    Column("to_stage", String(20), nullable=False),
    Column("changed_at", UTCDateTime, nullable=False, index=True),
    *_timestamps(),
)
stage_changes.append_constraint(CheckConstraint(stage_changes.c.from_stage.in_(STAGE_KEYS), name="change_from"))
stage_changes.append_constraint(CheckConstraint(stage_changes.c.to_stage.in_(STAGE_KEYS), name="change_to"))

# Emptied in this order, and filled in the reverse.
ALL_TABLES = (stage_changes, activities, deals, contacts, organizations)
