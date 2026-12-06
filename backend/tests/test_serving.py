"""Serving the built frontend, as npm start and Render do."""

import pytest
from conftest import signed_in
from fastapi.testclient import TestClient

from accountable import main
from accountable.main import app

PAGE = "<!doctype html><title>Accountable</title>"
SCRIPT = "console.log('built')"


@pytest.fixture
def built(tmp_path, monkeypatch) -> TestClient:
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text(PAGE)
    (dist / "assets" / "index-abc123.js").write_text(SCRIPT)
    (tmp_path / "secret.txt").write_text("not for the web")
    monkeypatch.setattr(main, "FRONTEND", dist)
    return TestClient(app, base_url="http://localhost")


@pytest.mark.parametrize("address", ["/", "/deals", "/organizations/12", "/pipeline?stage=won", "/nothing-like-this"])
def test_every_app_address_gets_the_apps_page_signed_out(built, address):
    reply = built.get(address)
    assert reply.status_code == 200
    assert reply.text == PAGE
    assert reply.headers["content-type"].startswith("text/html")
    assert reply.headers["cache-control"] == "no-cache"


def test_built_files_are_served(built):
    reply = built.get("/assets/index-abc123.js")
    assert reply.status_code == 200
    assert reply.text == SCRIPT


def test_a_missing_built_file_gets_the_page(built):
    assert built.get("/assets/gone.js").text == PAGE


@pytest.mark.parametrize("address", ["/..%2Fsecret.txt", "/assets/..%2F..%2Fsecret.txt", "/%2E%2E/secret.txt"])
def test_nothing_outside_the_build_is_served(built, address):
    assert "not for the web" not in built.get(address).text


@pytest.mark.parametrize("address", ["/api", "/api/", "/api/nothing-here", "/api/organizations/1/nothing"])
def test_api_addresses_never_get_the_page(built, database, address):
    signed_out = built.get(address)
    assert signed_out.status_code == 401
    signed = built.get(address, headers=signed_in())
    assert signed.status_code == 404
    assert signed.json() == {"detail": "Not Found"}


def test_the_api_still_answers_with_a_built_frontend(built, database):
    assert built.get("/api/meta", headers=signed_in()).json()["stages"]


def test_without_a_build_nothing_is_served_outside_the_api():
    assert TestClient(app, base_url="http://localhost").get("/").status_code == 404


def test_starting_up_builds_the_database_and_fetches_the_signing_keys(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'first.db'}")
    monkeypatch.setattr(main.auth, "_saved", {})
    main.db.dispose()
    warmed = []
    monkeypatch.setattr(main.auth, "warm", lambda: warmed.append(True))
    with TestClient(app, base_url="http://localhost") as client:
        assert warmed == [True]
        assert client.get("/api/organizations", headers=signed_in()).json()
    main.db.dispose()


@pytest.mark.parametrize("method", ["GET", "POST", "PUT", "PATCH", "DELETE"])
@pytest.mark.parametrize("address", ["/api", "/api/nothing-here", "/api/organizations/1/nothing"])
def test_an_unknown_api_address_is_missing_whatever_the_method(built, database, method, address):
    reply = built.request(method, address, json={}, headers=signed_in())
    assert reply.status_code == 404
    assert reply.json() == {"detail": "Not Found"}
