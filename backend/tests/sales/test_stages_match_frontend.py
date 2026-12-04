"""STAGE-1: the frontend's stage, status and lost-reason lists match the backend's rules."""

import re

from backend.core.settings import ROOT
from backend.sales import rules
from backend.sales.tables import STATUS_KEYS

SOURCE = (ROOT / "frontend" / "src" / "sales" / "stages.ts").read_text()


def _block(name: str) -> str:
    start = SOURCE.index("= [", SOURCE.index(f"export const {name}"))
    return SOURCE[start : SOURCE.index("];", start)]


def _entries(name: str) -> list[dict[str, str]]:
    rows = []
    for obj in re.findall(r"\{([^{}]*key:[^{}]*)\}", _block(name)):
        rows.append(dict(re.findall(r"(\w+):\s*'?([^,']+)'?", obj)))
    return rows


def test_stages_match():
    frontend = [(r["key"], r["name"], int(r["probability"]), r["open"] == "true") for r in _entries("STAGES")]
    backend = [(s.key, s.name, s.probability, s.open) for s in rules.STAGES]
    assert frontend == backend


def test_statuses_match():
    assert tuple(r["key"] for r in _entries("STATUSES")) == STATUS_KEYS


def test_lost_reasons_match():
    assert {r["key"]: r["name"] for r in _entries("LOST_REASONS")} == rules.LOST_REASON_NAMES
