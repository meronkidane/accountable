"""Writes the OpenAPI schema to frontend/src/lib/api/openapi.json. `npm run api:types` runs it."""

import json
import sys

from backend.core.settings import ROOT
from backend.main import openapi_app

TARGET = ROOT / "frontend" / "src" / "lib" / "api" / "openapi.json"


def schema_text() -> str:
    return json.dumps(openapi_app().openapi(), indent=2, sort_keys=True) + "\n"


def main() -> int:
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    TARGET.write_text(schema_text())
    print(f"Wrote {TARGET.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
