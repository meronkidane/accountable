"""Pydantic models for every sales request and response."""

from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import (
    AfterValidator,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    EmailStr,
    Field,
    StringConstraints,
    field_validator,
)

from backend.sales.rules import normalize_website

StageKey = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
StatusKey = Literal["lead", "qualified", "customer"]
LostReason = Literal["price", "timing", "competitor", "no_decision", "other"]
ActivityType = Literal["note", "call", "email"]
Kind = Literal["organization", "contact", "deal", "activity"]


def _blank_to_none(value):
    if isinstance(value, str) and not value.strip():
        return None
    return value.strip() if isinstance(value, str) else value


def _optional(max_length: int):
    return Annotated[
        Annotated[str, StringConstraints(strip_whitespace=True, max_length=max_length)] | None,
        BeforeValidator(_blank_to_none),
    ]


Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Optional200 = _optional(200)
Optional100 = _optional(100)
Optional50 = _optional(50)
Notes = _optional(5000)
Email = Annotated[EmailStr | None, BeforeValidator(_blank_to_none)]
Description = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5000)]
Money = Annotated[int, Field(ge=0, le=100_000_000)]
Percent = Annotated[int, Field(ge=0, le=100)]


def _website(value: str | None) -> str | None:
    return normalize_website(value)


Website = Annotated[
    Annotated[str, StringConstraints(max_length=500)] | None,
    BeforeValidator(_blank_to_none),
    AfterValidator(_website),
]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


# Shared pieces


class Ref(BaseModel):
    id: int
    name: str


class Blocker(BaseModel):
    kind: Kind
    id: int
    name: str


class DeleteCheck(BaseModel):
    can_delete: bool
    name: str
    activities: int = 0
    stage_changes: int = 0
    blockers: list[Blocker] = []


class Page(BaseModel):
    total: int
    page: int
    page_size: int


# Organizations


class OrganizationCreate(Input):
    name: Name
    website: Website = None
    industry: Optional100 = None
    notes: Notes = None


class OrganizationUpdate(Input):
    name: Name | None = None
    website: Website = None
    industry: Optional100 = None
    notes: Notes = None


class OrganizationRow(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    contacts: int
    open_deals: int
    open_value: int


class OrganizationPage(Page):
    items: list[OrganizationRow]


class OrgContact(BaseModel):
    id: int
    name: str
    job_title: str | None
    status: StatusKey
    email: str | None


class DealSummary(BaseModel):
    id: int
    name: str
    stage: StageKey
    value: int
    close_date: date
    is_late: bool


class Organization(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    created_at: datetime
    updated_at: datetime
    contacts: list[OrgContact]
    deals: list[DealSummary]
    open_deals: int
    open_value: int
    won_value: int


# Contacts


class ContactCreate(Input):
    name: Name
    organization_id: int
    status: StatusKey = "lead"
    email: Email = None
    phone: Optional50 = None
    job_title: Optional200 = None


class ContactUpdate(Input):
    name: Name | None = None
    organization_id: int | None = None
    status: StatusKey | None = None
    email: Email = None
    phone: Optional50 = None
    job_title: Optional200 = None


class ContactRow(BaseModel):
    id: int
    name: str
    status: StatusKey
    organization: Ref
    job_title: str | None
    email: str | None
    phone: str | None


class ContactPage(Page):
    items: list[ContactRow]


class Contact(ContactRow):
    created_at: datetime
    updated_at: datetime
    deals: list[DealSummary]


# Deals


class DealCreate(Input):
    name: Name
    organization_id: int
    contact_id: int
    stage: StageKey = "new"
    value: Money
    probability: Percent | None = None
    close_date: date
    lost_reason: LostReason | None = None


class DealUpdate(Input):
    name: Name | None = None
    organization_id: int | None = None
    contact_id: int | None = None
    stage: StageKey | None = None
    value: Money | None = None
    probability: Percent | None = None
    close_date: date | None = None
    lost_reason: LostReason | None = None


class DealRow(BaseModel):
    id: int
    name: str
    organization: Ref
    contact: Ref
    stage: StageKey
    value: int
    probability: int
    close_date: date
    lost_reason: LostReason | None
    is_late: bool


class DealPage(Page):
    items: list[DealRow]


class Deal(DealRow):
    expected_revenue: int
    created_at: datetime
    updated_at: datetime


class NewCustomer(BaseModel):
    id: int
    name: str


class DealSaved(BaseModel):
    deal: Deal
    new_customer: NewCustomer | None = None


class MoveRequest(Input):
    stage: StageKey
    after_id: int | None = None
    lost_reason: LostReason | None = None


# Activities and timelines


class ActivityCreate(Input):
    type: ActivityType
    contact_id: int | None = None
    deal_id: int | None = None
    description: Description
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    done: bool = False

    @field_validator("occurred_at")
    @classmethod
    def _aware(cls, value: datetime | None):
        if value is not None and value.tzinfo is None:
            raise ValueError("Enter when it happened with a time zone.")
        return value


class ActivityUpdate(Input):
    type: ActivityType | None = None
    description: Description | None = None
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    done: bool | None = None

    @field_validator("occurred_at")
    @classmethod
    def _aware(cls, value: datetime | None):
        if value is not None and value.tzinfo is None:
            raise ValueError("Enter when it happened with a time zone.")
        return value


class Activity(BaseModel):
    id: int
    type: ActivityType
    contact_id: int | None
    deal_id: int | None
    description: str
    occurred_at: datetime
    follow_up_date: date | None
    done: bool
    created_at: datetime
    updated_at: datetime


class TimelineEntry(BaseModel):
    kind: Literal["activity", "stage_change"]
    id: int
    at: datetime
    type: ActivityType | None = None
    description: str | None = None
    follow_up_date: date | None = None
    done: bool | None = None
    from_stage: StageKey | None = None
    to_stage: StageKey | None = None
    deal: Ref | None = None


class Timeline(BaseModel):
    items: list[TimelineEntry]
    total: int
    offset: int
    limit: int


# Follow-ups


class FollowUp(BaseModel):
    id: int
    type: ActivityType
    description: str
    occurred_at: datetime
    follow_up_date: date
    bucket: Literal["overdue", "today", "upcoming"]
    on_kind: Literal["contact", "deal"]
    on: Ref
    organization: Ref


class FollowUpCounts(BaseModel):
    overdue: int
    today: int
    upcoming: int
    total: int


class FollowUps(BaseModel):
    today: date
    items: list[FollowUp]
    counts: FollowUpCounts
    offset: int
    limit: int


# Pipeline


class Card(BaseModel):
    id: int
    name: str
    organization: Ref
    contact_id: int
    value: int
    probability: int
    close_date: date
    lost_reason: LostReason | None
    is_late: bool


class Column(BaseModel):
    stage: StageKey
    cards: list[Card]
    count: int
    value: int
    expected: int | None


class Pipeline(BaseModel):
    today: date
    columns: list[Column]
    open_count: int
    open_value: int
    open_expected: int


# Dashboard


class PeriodFigures(BaseModel):
    revenue: int
    deals: int


class OpenFigures(BaseModel):
    value: int
    count: int
    expected: int


class Month(BaseModel):
    month: date
    revenue: int
    deals: int
    so_far: bool


class StageFigures(BaseModel):
    stage: StageKey
    count: int
    value: int
    expected: int


class FunnelStep(BaseModel):
    stage: StageKey
    value: int
    count: int
    share: int | None


class RecentEntry(BaseModel):
    kind: Literal["activity", "stage_change"]
    id: int
    at: datetime
    type: ActivityType | None = None
    description: str | None = None
    from_stage: StageKey | None = None
    to_stage: StageKey | None = None
    on_kind: Literal["contact", "deal"]
    on: Ref


class Dashboard(BaseModel):
    today: date
    this_month: PeriodFigures
    last_month: PeriodFigures
    open: OpenFigures
    months: list[Month]
    by_stage: list[StageFigures]
    funnel: list[FunnelStep]
    recent: list[RecentEntry]


# Search


class SearchHit(BaseModel):
    id: int
    name: str
    detail: str | None = None
    stage: StageKey | None = None
    value: int | None = None


class SearchGroup(BaseModel):
    items: list[SearchHit]
    total: int


class SearchResults(BaseModel):
    q: str
    organizations: SearchGroup
    contacts: SearchGroup
    deals: SearchGroup
