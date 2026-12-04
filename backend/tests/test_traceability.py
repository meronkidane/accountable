"""Every requirement ID in docs/spec.md appears in the traceability table in docs/plan.md."""

import re
from pathlib import Path

DOCS = Path(__file__).resolve().parents[2] / "docs"
ID = re.compile(r"\*\*((?:RUN|REC|STAGE|DASH|ORG|CON|DEAL|PIPE|TABLE|SRCH|ACT|DEL|A11Y|PERF|LOOK)-\d+)\b")


def test_every_requirement_is_traced():
    spec_ids = set(ID.findall((DOCS / "spec.md").read_text()))
    assert len(spec_ids) > 70
    plan = (DOCS / "plan.md").read_text()
    table = plan[plan.index("### Traceability"):]
    traced = set(re.findall(r"^\| ([A-Z0-9]+-\d+) \|", table, re.MULTILINE))
    assert spec_ids - traced == set()
