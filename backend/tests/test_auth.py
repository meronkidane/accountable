"""The sign-in check: which tokens are accepted, and who the person is."""

import jwt
import pytest
from conftest import BAD_SIGN_INS, DANA, SAM, StandInKeys, signed_in, token
from fastapi import HTTPException, Request
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from accountable import auth, db
from accountable.crm.tables import organizations
from accountable.main import app


def saved_people() -> list[tuple]:
    with db.reading() as conn:
        return [tuple(row) for row in conn.execute(select(auth.users).order_by(auth.users.c.email))]


def organization_count() -> int:
    with db.reading() as conn:
        return conn.scalar(select(func.count()).select_from(organizations)) or 0


def bearer(value: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {value}"}


@pytest.fixture
def client(database) -> TestClient:
    return TestClient(app, base_url="http://localhost", raise_server_exceptions=False)


def test_a_valid_token_is_accepted_and_the_person_comes_from_it(client):
    assert client.get("/api/meta", headers=signed_in(DANA)).status_code == 200
    assert saved_people() == [(DANA.id, DANA.email, DANA.display_name)]


def test_the_scheme_is_read_in_any_case(client):
    assert client.get("/api/meta", headers={"Authorization": f"bearer {token()}"}).status_code == 200


@pytest.mark.parametrize("headers", BAD_SIGN_INS.values(), ids=BAD_SIGN_INS.keys())
def test_a_bad_sign_in_gets_401_and_changes_nothing(client, headers):
    for reply in (
        client.get("/api/dashboard", headers=headers),
        client.post("/api/organizations", json={"name": "Planted"}, headers=headers),
    ):
        assert reply.status_code == 401
        assert reply.json() == {"detail": "Sign in to continue."}
        assert reply.headers["www-authenticate"] == "Bearer"
    assert organization_count() == 0
    assert saved_people() == []


def test_the_person_is_never_taken_from_the_body_the_address_or_another_header(client):
    client.get("/api/meta", headers=signed_in(SAM))
    reply = client.post(
        f"/api/organizations?user_id={SAM.id}&created_by={SAM.id}",
        json={"name": "Harbor & Pine", "created_by": SAM.id, "updated_by": SAM.id, "user_id": SAM.id},
        headers={**signed_in(DANA), "X-User-Id": SAM.id, "X-Forwarded-User": SAM.email},
    )
    assert reply.status_code == 201
    assert reply.json()["created_by_name"] == "Dana Reyes"
    assert reply.json()["updated_by_name"] == "Dana Reyes"


@pytest.mark.parametrize(
    "details, shown",
    [
        ({"display_name": "Dana Reyes"}, "Dana Reyes"),
        ({"full_name": "Dana Reyes"}, "Dana Reyes"),
        ({"name": "Dana Reyes"}, "Dana Reyes"),
        ({"display_name": "  ", "full_name": "Dana R.", "name": "D"}, "Dana R."),
        ({"display_name": "Dana", "full_name": "Dana R."}, "Dana"),
        ({"display_name": 7}, None),
        ({}, None),
    ],
)
def test_the_display_name_is_read_from_wherever_supabase_kept_it(client, details, shown):
    assert client.get("/api/meta", headers=bearer(token(user_metadata=details))).status_code == 200
    assert saved_people() == [(DANA.id, DANA.email, shown)]


def test_a_token_with_no_user_metadata_is_still_accepted(client):
    assert client.get("/api/meta", headers=bearer(token(user_metadata=None))).status_code == 200
    assert saved_people() == [(DANA.id, DANA.email, None)]


def test_a_known_person_unchanged_writes_nothing(client, monkeypatch):
    client.get("/api/meta", headers=signed_in(DANA))

    def no_write():
        raise AssertionError("wrote to the database")

    monkeypatch.setattr(auth.db, "writing", no_write)
    assert client.get("/api/meta", headers=signed_in(DANA)).status_code == 200


def test_a_changed_email_or_name_is_saved(client):
    client.get("/api/meta", headers=signed_in(DANA))
    renamed = auth.Person(id=DANA.id, email="dana@harbor.example", display_name="Dana Reyes-Park")
    client.get("/api/meta", headers=signed_in(renamed))
    assert saved_people() == [(DANA.id, "dana@harbor.example", "Dana Reyes-Park")]


def test_someone_already_saved_by_another_copy_of_the_app_is_brought_up_to_date(client, monkeypatch):
    client.get("/api/meta", headers=signed_in(DANA))
    monkeypatch.setattr(auth, "_saved", {})
    client.get("/api/meta", headers=signed_in(DANA))
    assert saved_people() == [(DANA.id, DANA.email, DANA.display_name)]


def test_a_route_needs_the_middleware_to_have_checked_the_sign_in():
    with pytest.raises(HTTPException) as refused:
        auth.current_user(Request({"type": "http"}))
    assert refused.value.status_code == 401


# The signing keys


class NoKeys(StandInKeys):
    def fetch_data(self):
        return {"keys": []}


class Unreachable(StandInKeys):
    def fetch_data(self):
        raise jwt.PyJWKClientConnectionError("no route to host")


def test_startup_stops_with_a_clear_message_when_supabase_publishes_no_keys(monkeypatch):
    monkeypatch.setattr(auth, "_keys", NoKeys())
    with pytest.raises(RuntimeError, match="asymmetric signing keys"):
        auth.warm()


def test_startup_carries_on_when_supabase_cant_be_reached_yet(monkeypatch, caplog):
    monkeypatch.setattr(auth, "_keys", Unreachable())
    auth.warm()
    assert "Couldn't reach Supabase" in caplog.text


def test_startup_fetches_the_keys(monkeypatch):
    keys = StandInKeys()
    fetched = []
    monkeypatch.setattr(keys, "fetch_data", lambda: fetched.append(1) or keys.published)
    monkeypatch.setattr(auth, "_keys", keys)
    auth.warm()
    assert fetched


def test_supabase_unreachable_mid_request_is_not_mistaken_for_signing_out(client, monkeypatch):
    monkeypatch.setattr(auth, "_keys", Unreachable())
    reply = client.get("/api/meta", headers=signed_in())
    assert reply.status_code == 500
    assert reply.json() == {"detail": "Something went wrong."}


def test_the_keys_come_from_supabase_url(monkeypatch):
    monkeypatch.setattr(auth, "_keys", None)
    monkeypatch.setenv("SUPABASE_URL", "https://abcd.supabase.co/")
    assert auth._signing_keys().uri == "https://abcd.supabase.co/auth/v1/.well-known/jwks.json"


def test_without_supabase_url_nothing_can_be_checked(monkeypatch):
    monkeypatch.setattr(auth, "_keys", None)
    monkeypatch.delenv("SUPABASE_URL", raising=False)
    with pytest.raises(RuntimeError, match="SUPABASE_URL"):
        auth._signing_keys()
