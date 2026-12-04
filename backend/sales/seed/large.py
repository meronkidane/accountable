"""The large dataset for PERF-2: about 1,000 organizations, 5,000 contacts, 2,000 deals, 20,000 activities."""

import random
from datetime import timedelta

from faker import Faker

from backend.sales import rules
from backend.sales.seed.common import Clock, history, set_positions, slug, stage_path
from backend.sales.seed.sample import DEAL_KINDS, INDUSTRY_NAMES, TEXTS, TITLES

SEED = 4242
SIZES = {"organizations": 1000, "contacts": 5000, "deals": 2000, "activities": 20000}
OPEN_DEALS = 800
LOST_SHARE = 0.25


def build() -> dict[str, list[dict]]:
    rng = random.Random(SEED)
    fake = Faker("en_US")
    fake.seed_instance(SEED)
    clock = Clock(rng)
    t = clock.today
    industries = list(INDUSTRY_NAMES.values())
    window_start = rules.last_12_months(t)[0]
    window_days = (t - window_start).days

    organizations = []
    seen = set()
    while len(organizations) < SIZES["organizations"]:
        name = fake.company().replace(",", "")
        if name in seen:
            continue
        seen.add(name)
        at = clock.at(clock.days_ago(rng.randint(380, 900)))
        organizations.append(
            {
                "id": len(organizations) + 1,
                "name": name,
                "website": f"https://{slug(name)}.example",
                "industry": rng.choice(industries),
                "notes": None,
                "created_at": at,
                "updated_at": at,
            }
        )

    contacts = []
    for i in range(SIZES["contacts"]):
        org = organizations[i % len(organizations)] if i < len(organizations) else rng.choice(organizations)
        first, last = fake.first_name(), fake.last_name()
        at = clock.at(clock.days_ago(rng.randint(200, 380)))
        contacts.append(
            {
                "id": i + 1,
                "name": f"{first} {last}",
                "email": f"{first.lower()}.{last.lower()}@{org['website'].removeprefix('https://')}",
                "phone": f"(555) 555-01{rng.randint(0, 99):02d}",
                "job_title": rng.choice(TITLES),
                "organization_id": org["id"],
                "status": rng.choice(("lead", "lead", "qualified", "customer")),
                "created_at": at,
                "updated_at": at,
            }
        )

    deals, changes = [], []
    open_stages = rules.OPEN_STAGES
    for i in range(SIZES["deals"]):
        did = i + 1
        contact = rng.choice(contacts)
        if i < OPEN_DEALS:
            stage = open_stages[i % len(open_stages)]
            close = t + timedelta(days=rng.randint(-40, 150))
            last_change = t - timedelta(days=rng.randint(1, 60))
        else:
            stage = "lost" if rng.random() < LOST_SHARE else "won"
            close = window_start + timedelta(days=rng.randint(0, window_days))
            last_change = close
        if stage == "won":
            contact["status"] = "customer"
        path = stage_path(stage, rng)
        created_at, deal_changes = history(clock, did, path, last_change)
        changes.extend(deal_changes)
        deals.append(
            {
                "id": did,
                "name": f"{organizations[contact['organization_id'] - 1]['name']} {rng.choice(DEAL_KINDS)}",
                "organization_id": contact["organization_id"],
                "contact_id": contact["id"],
                "stage": stage,
                "value": rng.randrange(5_000, 80_001, 500),
                "probability": rules.usual_probability(stage),
                "close_date": close,
                "lost_reason": rng.choice(("price", "timing", "competitor", "no_decision", "other"))
                if stage == "lost"
                else None,
                "position": 0.0,
                "created_at": created_at,
                "updated_at": deal_changes[-1]["changed_at"] if deal_changes else created_at,
            }
        )
    set_positions(deals)

    activities = []
    for i in range(SIZES["activities"]):
        kind = rng.choice(("note", "call", "email"))
        on_deal = rng.random() < 0.5
        occurred = clock.at(clock.days_ago(int(360 * rng.random() ** 2)))
        follow_up = None
        done = False
        roll = rng.random()
        if roll < 0.02:
            follow_up = t + timedelta(days=rng.randint(-14, 21))
        elif roll < 0.06:
            follow_up = occurred.date() + timedelta(days=rng.randint(2, 10))
            done = True
        activities.append(
            {
                "id": i + 1,
                "type": kind,
                "contact_id": None if on_deal else rng.choice(contacts)["id"],
                "deal_id": rng.choice(deals)["id"] if on_deal else None,
                "description": rng.choice(TEXTS[kind]),
                "occurred_at": occurred,
                "follow_up_date": follow_up,
                "done": done,
                "created_at": occurred,
                "updated_at": occurred,
            }
        )

    return {
        "organizations": organizations,
        "contacts": contacts,
        "deals": deals,
        "activities": activities,
        "stage_changes": [{"id": i, **c} for i, c in enumerate(changes, start=1)],
    }
