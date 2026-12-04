"""The committed frontend/src/lib/api/openapi.json matches the app's schema (3.1)."""

from backend.export_openapi import TARGET, schema_text


def test_committed_schema_is_current():
    assert TARGET.exists(), "Run npm run api:types"
    assert TARGET.read_text() == schema_text(), "The API changed. Run npm run api:types and commit the result."
