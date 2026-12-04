"""The sample data of spec 3.11, from a fixed seed and dated from today."""

import random
from datetime import date, timedelta

from backend.sales import rules
from backend.sales.seed.common import Clock, history, set_positions, slug, stage_path

SEED = 20261203

ORGANIZATIONS = [
    ("Northfield Freight", "logistics"),
    ("Tidemark Logistics", "logistics"),
    ("Bayline Couriers", "logistics"),
    ("Ironwood Haulage", "logistics"),
    ("Harbor & Pine Dental Group", "healthcare"),
    ("Larkspur Health Partners", "healthcare"),
    ("Fernhill Clinics", "healthcare"),
    ("Quarry Hill Physio", "healthcare"),
    ("Brightwater Pharmacy", "healthcare"),
    ("Copperline Retail", "retail"),
    ("Ridgeway Outfitters", "retail"),
    ("Juniper & Sage Home", "retail"),
    ("Marlow Street Grocers", "retail"),
    ("Granite Peak Manufacturing", "manufacturing"),
    ("Orchard Lane Foods", "manufacturing"),
    ("Kestrel Fabrication", "manufacturing"),
    ("Alder Creek Plastics", "manufacturing"),
    ("Silverbirch Credit Union", "financial services"),
    ("Cobalt Ridge Insurance", "financial services"),
    ("Westmere Capital", "financial services"),
    ("Hollins Bay Savings", "financial services"),
    ("Mesa Valley Schools", "education"),
    ("Wrenfield Academy", "education"),
    ("Pinecrest College", "education"),
    ("Lakeshore Learning Trust", "education"),
    ("Bramblewood Hotels", "hospitality"),
    ("Saltmarsh Inns", "hospitality"),
    ("Driftwood Resorts", "hospitality"),
    ("Old Mill Restaurants", "hospitality"),
    ("Keel & Compass Advisory", "professional services"),
    ("Bluestem Analytics", "professional services"),
    ("Ashgrove Legal", "professional services"),
    ("Thornbury Partners", "professional services"),
    ("Meridian Design Studio", "professional services"),
    ("Clearwater Accounting", "professional services"),
    ("Foxglove Architects", "professional services"),
]

INDUSTRY_NAMES = {
    "healthcare": "Healthcare",
    "logistics": "Logistics",
    "retail": "Retail",
    "manufacturing": "Manufacturing",
    "financial services": "Financial services",
    "education": "Education",
    "hospitality": "Hospitality",
    "professional services": "Professional services",
}

FIRST = """Dana Priya Marta Luis Kenji Hannah Grace Tom Owen Amara Ben Chloe Diego Elena Farah Gabe Hugo Iris Jonas Kira
Liam Maya Nadia Omar Petra Quinn Rosa Sam Talia Uma Victor Wendy Xavier Yara Zane Alice Bruno Carmen Dev Esme""".split()
LAST = """Whitfield Raman Kowalczyk Ortega Watanabe Brooks Okafor Fischer Hale Mensah Carter Dubois Alvarez Novak Haddad
Lindqvist Moreau Tanaka Becker Kaur Sullivan Rossi Nakamura Adeyemi Petrov Silva Jensen Ibrahim Walsh Costa""".split()
TITLES = [
    "Operations director",
    "Head of finance",
    "IT manager",
    "Chief executive",
    "Procurement lead",
    "Office manager",
    "Practice manager",
    "Head of operations",
    "Finance manager",
    "Systems administrator",
    "Chief operating officer",
    "Purchasing manager",
]
AREA_CODES = ["212", "312", "415", "503", "617", "702", "720", "206"]
DEAL_KINDS = [
    "annual plan",
    "renewal",
    "pilot",
    "expansion",
    "enterprise plan",
    "add-on seats",
    "analytics add-on",
    "multi-site rollout",
    "data module",
    "support upgrade",
]

NOTES = [
    "Asked for a second demo for their finance team.",
    "Their champion leaves in January. Find a second contact.",
    "Budget is approved for next quarter.",
    "Comparing us with two other vendors.",
    "Wants references from a customer in their industry.",
    "Happy with the pilot so far. Usage is up each week.",
    "Legal review is the last step.",
]
CALLS = [
    "Intro call. Interested in 25 seats from March.",
    "Agreed 60 seats. Waiting on their legal team.",
    "Walked through the proposal with their team.",
    "Quarterly check-in. No issues raised.",
    "Talked through pricing for the add-on.",
    "Call about rollout dates.",
]
EMAILS = [
    "Sent pricing for the analytics add-on.",
    "Sent answers to their security questionnaire.",
    "Sent the signed order form.",
    "Shared the case study they asked for.",
    "Sent the onboarding timeline.",
    "Followed up on the open questions from the demo.",
]
FOLLOW_UPS = [
    "Send the revised quote for 40 seats",
    "Chase the signed order form",
    "Check in after their security review",
    "Send the ROI summary before their board meets",
    "Confirm the Q1 budget is approved",
    "Draft success criteria for the pilot",
    "Walk through the proposal",
    "Send the onboarding timeline",
    "Agree the renewal start date",
    "Book the kickoff call",
    "Share the analytics add-on case study",
    "Go through the rollout plan",
    "Quarterly check-in",
    "Prepare the renewal pack",
    "Send the pilot report",
    "Introduce the support team",
]
TEXTS = {"note": NOTES, "call": CALLS, "email": EMAILS}

OPEN_COUNTS = {"new": 14, "qualified": 12, "proposal": 12, "negotiation": 10}
WON, LOST = 50, 22
RECENT_WON_OFFSETS = (0, 3, 9, 15, 22, 28)
RECENT_LOST_OFFSETS = (2, 6, 17, 25)
LATE_OFFSETS = (2, 5, 9, 16, 27, 40)
LOST_REASONS = ("price", "timing", "competitor", "no_decision", "other")


def _value(rng: random.Random) -> int:
    if rng.random() < 0.75:
        return rng.randrange(10_000, 35_001, 500)
    return rng.randrange(5_000, 80_001, 500)


def _won_dates(clock: Clock, rng: random.Random) -> list[date]:
    """Six in the last 30 days, one of them today; at least two in every past month, rising gently."""
    t = clock.today
    months = rules.last_12_months(t)
    cutoff = t - timedelta(days=rules.CLOSED_WINDOW_DAYS)
    dates = [t - timedelta(days=o) for o in RECENT_WON_OFFSETS]
    past = months[:-1]
    available = {}
    for m in past:
        start, end = rules.month_range(m)
        days = [start + timedelta(days=i) for i in range((end - start).days)]
        available[m] = [d for d in days if d < cutoff]
    counts = {m: sum(1 for d in dates if rules.month_start(d) == m) for m in past}
    remaining = WON - len(dates)
    alloc = {m: max(2 - counts[m], 0) for m in past}
    for m in past:
        if alloc[m] and not available[m]:
            raise AssertionError(f"No days left in {m} for two wins")
    remaining -= sum(alloc.values())
    weights = {m: (i + 3) for i, m in enumerate(past) if available[m]}
    total_weight = sum(weights.values())
    shares = {m: remaining * w / total_weight for m, w in weights.items()}
    extra = {m: int(s) for m, s in shares.items()}
    left = remaining - sum(extra.values())
    for m in sorted(shares, key=lambda m: shares[m] - extra[m], reverse=True)[:left]:
        extra[m] += 1
    for m in past:
        n = alloc[m] + extra.get(m, 0)
        dates += [rng.choice(available[m]) for _ in range(n)]
    return dates


def _lost_dates(clock: Clock, rng: random.Random) -> list[date]:
    t = clock.today
    first = rules.last_12_months(t)[0]
    cutoff = t - timedelta(days=rules.CLOSED_WINDOW_DAYS + 1)
    older = (cutoff - first).days
    dates = [t - timedelta(days=o) for o in RECENT_LOST_OFFSETS]
    dates += [first + timedelta(days=rng.randint(0, older)) for _ in range(LOST - len(dates))]
    return dates


def build() -> dict[str, list[dict]]:
    rng = random.Random(SEED)
    clock = Clock(rng)
    t = clock.today

    # Organizations
    organizations = []
    for i, (name, industry) in enumerate(ORGANIZATIONS, start=1):
        at = clock.at(clock.days_ago(rng.randint(380, 700)))
        organizations.append(
            {
                "id": i,
                "name": name,
                "website": f"https://{slug(name.split(' &')[0] if '&' in name else name)}.example",
                "industry": INDUSTRY_NAMES[industry],
                "notes": rng.choice(
                    [
                        None,
                        "Signed through a referral. Prefers email over calls.",
                        "Renews in the spring. Finance signs off on anything over $20,000.",
                        "Several sites. Each site manager has a say.",
                    ]
                ),
                "created_at": at,
                "updated_at": at,
            }
        )

    # Contacts: one to six per organization, 110 in all
    per_org = [3] * len(organizations)
    for _ in range(60):
        a, b = rng.randrange(len(per_org)), rng.randrange(len(per_org))
        if per_org[a] > 1 and per_org[b] < 6:
            per_org[a] -= 1
            per_org[b] += 1
    while sum(per_org) < 110:
        i = rng.randrange(len(per_org))
        if per_org[i] < 6:
            per_org[i] += 1
    statuses = ["customer"] * 40 + ["qualified"] * 25 + ["lead"] * 45
    rng.shuffle(statuses)
    contacts = []
    used_names = set()
    phone_numbers = list(range(100, 200))
    rng.shuffle(phone_numbers)
    for org, count in zip(organizations, per_org, strict=True):
        domain = org["website"].removeprefix("https://")
        for _ in range(count):
            while True:
                first, last = rng.choice(FIRST), rng.choice(LAST)
                if (first, last) not in used_names:
                    used_names.add((first, last))
                    break
            cid = len(contacts) + 1
            at = max(org["created_at"], clock.at(clock.days_ago(rng.randint(200, 420))))
            contacts.append(
                {
                    "id": cid,
                    "name": f"{first} {last}",
                    "email": f"{first.lower()}.{last.lower()}@{domain}",
                    "phone": f"({rng.choice(AREA_CODES)}) 555-01{phone_numbers[(cid - 1) % 100] - 100:02d}",
                    "job_title": rng.choice(TITLES) if rng.random() < 0.9 else None,
                    "organization_id": org["id"],
                    "status": statuses[cid - 1],
                    "created_at": at,
                    "updated_at": at,
                }
            )
    customers = [c for c in contacts if c["status"] == "customer"]

    # Deals
    deals, changes = [], []
    deal_names = set()

    def deal_name(org_name: str) -> str:
        short = org_name.split(" & ")[0] if " & " in org_name and rng.random() < 0.5 else org_name
        for _ in range(20):
            name = f"{short} {rng.choice(DEAL_KINDS)}"
            if name not in deal_names:
                deal_names.add(name)
                return name
        return f"{short} plan {len(deals) + 1}"

    def add(stage: str, contact: dict, close: date, last_change: date, lost_reason=None, probability=None):
        did = len(deals) + 1
        org = organizations[contact["organization_id"] - 1]
        path = stage_path(stage, rng)
        created_at, deal_changes = history(clock, did, path, last_change)
        if created_at < contact["created_at"]:
            created_at = contact["created_at"]
            for ch in deal_changes:
                if ch["changed_at"] <= created_at:
                    ch["changed_at"] = ch["created_at"] = ch["updated_at"] = created_at + timedelta(hours=1)
        updated_at = deal_changes[-1]["changed_at"] if deal_changes else created_at
        deals.append(
            {
                "id": did,
                "name": deal_name(org["name"]),
                "organization_id": org["id"],
                "contact_id": contact["id"],
                "stage": stage,
                "value": _value(rng),
                "probability": probability if probability is not None else rules.usual_probability(stage),
                "close_date": close,
                "lost_reason": lost_reason,
                "position": 0.0,
                "created_at": created_at,
                "updated_at": updated_at,
            }
        )
        changes.extend(deal_changes)

    for close in _won_dates(clock, rng):
        add("won", rng.choice(customers), close, close)
    for i, close in enumerate(_lost_dates(clock, rng)):
        add("lost", rng.choice(contacts), close, close, lost_reason=LOST_REASONS[i % len(LOST_REASONS)])

    late_stages = ["qualified", "proposal", "negotiation", "proposal", "new", "negotiation"]
    late = list(zip(late_stages, LATE_OFFSETS, strict=True))
    hand_set = {"qualified": 30, "proposal": 60, "negotiation": 85, "new": 15}
    hand_left = dict.fromkeys(hand_set, 1) | {"proposal": 2}
    for stage, count in OPEN_COUNTS.items():
        lates = [offset for s, offset in late if s == stage]
        for k in range(count):
            if k < len(lates):
                close = t - timedelta(days=lates[k])
            else:
                close = t + timedelta(days=rng.randint(1, 150))
            last_change = t - timedelta(days=rng.randint(1, 45))
            probability = None
            if hand_left.get(stage) and k >= len(lates):
                probability = hand_set[stage] - 5 * hand_left[stage] + 5
                hand_left[stage] -= 1
            add(stage, rng.choice(contacts), close, last_change, probability=probability)
    set_positions(deals)

    # Activities
    activities = []

    def activity(kind, on_contact, on_deal, description, occurred_at, follow_up=None, done=False):
        activities.append(
            {
                "id": len(activities) + 1,
                "type": kind,
                "contact_id": on_contact,
                "deal_id": on_deal,
                "description": description,
                "occurred_at": occurred_at,
                "follow_up_date": follow_up,
                "done": done,
                "created_at": occurred_at,
                "updated_at": occurred_at,
            }
        )

    open_deals = [d for d in deals if rules.is_open(d["stage"])]

    def target(prefer_open: bool = False):
        if rng.random() < 0.5:
            d = rng.choice(open_deals if prefer_open else deals)
            return None, d["id"]
        return rng.choice(contacts)["id"], None

    # 25 open follow-ups: 6 overdue, 3 due today, 16 in the next three weeks
    plan = [t - timedelta(days=d) for d in (1, 3, 5, 8, 11, 14)]
    plan += [t] * 3
    plan += [t + timedelta(days=d) for d in sorted(rng.sample(range(1, 22), 16))]
    for i, due in enumerate(plan):
        on_contact, on_deal = target(prefer_open=True)
        occurred = clock.at(min(due, t) - timedelta(days=rng.randint(1, 6)))
        activity(rng.choice(("call", "email", "note")), on_contact, on_deal, FOLLOW_UPS[i % len(FOLLOW_UPS)], occurred, due)

    # 40 older follow-ups, done
    for i in range(40):
        on_contact, on_deal = target()
        day = clock.days_ago(rng.randint(30, 330))
        activity(
            rng.choice(("call", "email")),
            on_contact,
            on_deal,
            FOLLOW_UPS[(i + 5) % len(FOLLOW_UPS)],
            clock.at(day),
            day + timedelta(days=rng.randint(3, 14)),
            True,
        )

    # The rest, spread over 12 months and busier in recent weeks
    while len(activities) < 450:
        kind = rng.choice(("note", "call", "email"))
        on_contact, on_deal = target()
        days = int(360 * rng.random() ** 2.2)
        # A few on today, as on a real working day, so today's stage changes show in recent activity too.
        if days == 0 and rng.random() < 0.85:
            days = 1
        activity(kind, on_contact, on_deal, rng.choice(TEXTS[kind]), clock.at(clock.days_ago(days)))

    return {
        "organizations": organizations,
        "contacts": contacts,
        "deals": deals,
        "activities": activities,
        "stage_changes": [{"id": i, **c} for i, c in enumerate(changes, start=1)],
    }
