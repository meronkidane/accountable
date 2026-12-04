"""PERF-1, 3.9: with the large dataset, each request answers in under 200 milliseconds."""

import time

import pytest

LIMIT = 0.2


@pytest.fixture(scope="module")
def large_client(tmp_path_factory):
    import os

    from fastapi.testclient import TestClient

    from backend.main import create_app
    from backend.seed import reset

    old = {k: os.environ.get(k) for k in ("ACCOUNTABLE_DB", "ACCOUNTABLE_TODAY")}
    os.environ["ACCOUNTABLE_DB"] = str(tmp_path_factory.mktemp("perf") / "large.db")
    os.environ["ACCOUNTABLE_TODAY"] = "2026-12-03"
    app = create_app()
    reset(app.state.engine, "large")
    with TestClient(app) as client:
        yield client
    app.state.engine.dispose()
    for k, v in old.items():
        if v is None:
            os.environ.pop(k, None)
        else:
            os.environ[k] = v


REQUESTS = [
    "/api/dashboard",
    "/api/pipeline",
    "/api/follow-ups",
    "/api/search?q=an",
    "/api/organizations",
    "/api/organizations?sort=open_value&order=desc",
    "/api/organizations?sort=contacts",
    "/api/organizations?q=inc",
    "/api/contacts",
    "/api/contacts?sort=organization&order=desc",
    "/api/contacts?q=smith&status=customer",
    "/api/deals",
    "/api/deals?sort=stage",
    "/api/deals?filter=late&sort=close_date",
    "/api/deals?q=renewal",
    "/api/contacts/1/timeline",
    "/api/deals/1/timeline",
    "/api/organizations/1",
]


@pytest.mark.parametrize("path", REQUESTS)
def test_answers_in_under_200_ms(large_client, path):
    large_client.get(path)  # warm up
    started = time.perf_counter()
    r = large_client.get(path)
    elapsed = time.perf_counter() - started
    assert r.status_code == 200
    assert elapsed < LIMIT, f"{path} took {elapsed * 1000:.0f} ms"
