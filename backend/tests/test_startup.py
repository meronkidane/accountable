"""RUN-3, RUN-4: a new database is created and seeded; an existing one is left alone."""

from fastapi.testclient import TestClient

from backend.main import create_app


def test_new_database_is_created_and_seeded(tmp_path, monkeypatch):
    path = tmp_path / "nested" / "fresh.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))  # ACCOUNTABLE_DB is honoured
    app = create_app()
    assert path.exists()
    with TestClient(app) as c:
        assert c.get("/api/organizations").json()["total"] == 36
    app.state.engine.dispose()


def test_existing_database_is_left_alone_and_keeps_every_change(tmp_path, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "kept.db"))
    first = create_app()
    with TestClient(first) as c:
        org = c.post("/api/organizations", json={"name": "Kept Co"}).json()
        c.patch("/api/organizations/1", json={"notes": "Changed"})
        c.delete(f"/api/deals/{c.get('/api/deals').json()['items'][0]['id']}")
        deals_after = c.get("/api/deals").json()["total"]
    first.state.engine.dispose()

    second = create_app()  # a restart on the same file
    with TestClient(second) as c:
        assert c.get(f"/api/organizations/{org['id']}").json()["name"] == "Kept Co"
        assert c.get("/api/organizations/1").json()["notes"] == "Changed"
        assert c.get("/api/organizations").json()["total"] == 37
        assert c.get("/api/deals").json()["total"] == deals_after == 119
    second.state.engine.dispose()


def test_health_gives_today():
    app = create_app()
    with TestClient(app) as c:
        assert c.get("/api/health").json() == {"status": "ok", "today": "2026-12-03"}
    app.state.engine.dispose()


def test_reset_is_404_without_test_mode():
    app = create_app()
    with TestClient(app) as c:
        assert c.post("/api/test/reset", json={"dataset": "empty"}).status_code == 404
    app.state.engine.dispose()


def test_reset_in_test_mode(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TEST_MODE", "1")
    app = create_app()
    with TestClient(app) as c:
        assert c.post("/api/test/reset", json={"dataset": "empty"}).status_code == 204
        assert c.get("/api/organizations").json()["total"] == 0
        assert c.post("/api/test/reset", json={"dataset": "sample"}).status_code == 204
        assert c.get("/api/organizations").json()["total"] == 36
    app.state.engine.dispose()
