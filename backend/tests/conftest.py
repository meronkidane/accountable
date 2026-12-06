"""Shared pytest setup.

The guard below runs before anything else, so a wrong DATABASE_URL stops the run
before a test can touch real data.
"""

import json
import os
import shutil
import time
from collections.abc import Generator, Iterator
from contextlib import contextmanager
from datetime import date, datetime
from pathlib import Path
from typing import Any

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from jwt.algorithms import ECAlgorithm
from jwt.utils import base64url_encode
from sqlalchemy import insert, make_url, select
from sqlalchemy.exc import ArgumentError

PROJECT_ROOT = Path(__file__).resolve().parents[2]
REAL_DATA_FOLDER = PROJECT_ROOT / "data"

TODAY = date(2026, 10, 31)
NOW = datetime(2026, 10, 31, 15, 0, 0)


def database_refusal(setting: str | None) -> str | None:
    """Why the tests won't run against this DATABASE_URL, or None if they will.
    Only a SQLite file outside data/ is safe: anything else could be real data."""
    if not setting:
        return "DATABASE_URL isn't set. Run the tests with npm test."
    try:
        url = make_url(setting)
    except ArgumentError:
        return f"Refusing to run against {setting}: it isn't a database address."
    if url.get_backend_name() != "sqlite" or not url.database or url.database == ":memory:":
        return "Refusing to run against that DATABASE_URL: the tests use a SQLite file of their own."
    if (PROJECT_ROOT / url.database).resolve().is_relative_to(REAL_DATA_FOLDER.resolve()):
        return f"Refusing to run against {url.database}: that's where real data lives."
    return None


def _check_database() -> None:
    refusal = database_refusal(os.environ.get("DATABASE_URL"))
    if refusal:
        pytest.exit(refusal, returncode=2)


_check_database()

from accountable import auth, db
from accountable.crm import rules
from accountable.crm.tables import activities, contacts, deals, organizations


def sqlite_url(path: Path) -> str:
    return f"sqlite:///{path}"


@contextmanager
def using_database(path: Path) -> Generator[None]:
    """Points the app at this file, for fixtures that outlive a single test."""
    with pytest.MonkeyPatch.context() as patch:
        patch.setenv("DATABASE_URL", sqlite_url(path))
        db.dispose()
        yield
        db.dispose()


# Signing in. One test key for the whole run, published the way Supabase publishes
# its keys, so auth checks tokens exactly as it does for real without reaching Supabase.

TEST_KEY = ec.generate_private_key(ec.SECP256R1())
OTHER_KEY = ec.generate_private_key(ec.SECP256R1())
TEST_KID = "test-key"


class StandInKeys(jwt.PyJWKClient):
    """Supabase's published keys, without the network."""

    def __init__(self) -> None:
        super().__init__("http://keys.invalid/auth/v1/.well-known/jwks.json", cache_jwk_set=False)
        public = ECAlgorithm.to_jwk(TEST_KEY.public_key(), as_dict=True)
        self.published = {"keys": [{**public, "kid": TEST_KID, "alg": "ES256", "use": "sig"}]}

    def fetch_data(self) -> Any:
        return self.published


auth._keys = StandInKeys()


DANA = auth.Person(id="6f1d2a52-1111-4d7e-9c43-0d1f5c1a0001", email="dana@example.com", display_name="Dana Reyes")
SAM = auth.Person(id="6f1d2a52-2222-4d7e-9c43-0d1f5c1a0002", email="sam@example.com", display_name="Sam Carter")


def token(
    person: auth.Person = DANA,
    *,
    key: ec.EllipticCurvePrivateKey = TEST_KEY,
    kid: str = TEST_KID,
    expires_in: int = 3600,
    algorithm: str = "ES256",
    **claims: Any,
) -> str:
    """A Supabase access token for this person. A claim given as None is left out."""
    issued = int(time.time())
    metadata = {} if person.display_name is None else {"display_name": person.display_name}
    payload = {
        "iss": "http://127.0.0.1/auth/v1",
        "sub": person.id,
        "aud": "authenticated",
        "role": "authenticated",
        "email": person.email,
        "is_anonymous": False,
        "user_metadata": metadata,
        "iat": issued,
        "exp": issued + expires_in,
        **claims,
    }
    payload = {name: value for name, value in payload.items() if value is not None}
    return jwt.encode(payload, key, algorithm=algorithm, headers={"kid": kid})


def signed_in(person: auth.Person = DANA) -> dict[str, str]:
    return {"Authorization": f"Bearer {token(person)}"}


def _bearer(value: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {value}"}


def _unsigned(**claims: Any) -> str:
    """A token that claims everything a good one does, with no signature at all."""
    good = jwt.decode(token(**claims), options={"verify_signature": False})
    header = {"alg": "none", "typ": "JWT", "kid": TEST_KID}
    return ".".join(base64url_encode(json.dumps(part).encode()).decode() for part in (header, good)) + "."


# Every way a request can fail to be signed in. Each must get a 401.
BAD_SIGN_INS: dict[str, dict[str, str]] = {
    "no token": {},
    "expired": _bearer(token(expires_in=-60)),
    "another key": _bearer(token(key=OTHER_KEY)),
    "unknown key id": _bearer(token(kid="someone-elses")),
    "not signed": _bearer(_unsigned()),
    "wrong audience": _bearer(token(aud="someone-else")),
    "no audience": _bearer(token(aud=None)),
    "no expiry": _bearer(token(exp=None)),
    "anonymous": _bearer(token(is_anonymous=True)),
    "publishable key's role": _bearer(token(role="anon")),
    "no person": _bearer(token(sub=None)),
    "no email": _bearer(token(email=None)),
    "not a token": _bearer("not-a-token"),
    "empty bearer": {"Authorization": "Bearer "},
    "not bearer": {"Authorization": f"Basic {token()}"},
    "token alone": {"Authorization": token()},
}


@pytest.fixture(autouse=True)
def no_built_frontend(tmp_path_factory, monkeypatch) -> None:
    """A frontend built on this computer mustn't change what the tests see."""
    from accountable import main

    monkeypatch.setattr(main, "FRONTEND", tmp_path_factory.getbasetemp() / "no-frontend")


@pytest.fixture(scope="session")
def migrated_file(tmp_path_factory) -> Path:
    """One database built from the migrations, which takes about 50ms. Tests copy it."""
    path = tmp_path_factory.mktemp("migrated") / "migrated.db"
    with using_database(path):
        db.prepare_database(lambda _conn: None)
    return path


@pytest.fixture
def database(migrated_file, tmp_path, monkeypatch) -> Iterator[Path]:
    """A fresh, empty database in a folder of its own."""
    path = tmp_path / "test.db"
    shutil.copyfile(migrated_file, path)
    monkeypatch.setenv("DATABASE_URL", sqlite_url(path))
    monkeypatch.setattr(auth, "_saved", {})
    db.dispose()
    yield path
    db.dispose()


class Make:
    """Puts records straight in the database, so a test can focus on one thing."""

    def organization(self, name: str = "Harbor & Pine", **values: Any) -> int:
        with db.writing() as conn:
            return db.inserted_id(conn.execute(insert(organizations).values(name=name, **values)))

    def contact(self, name: str = "Sam Carter", **values: Any) -> int:
        with db.writing() as conn:
            return db.inserted_id(conn.execute(insert(contacts).values(name=name, **values)))

    def deal(self, name: str = "Annual support", **values: Any) -> int:
        row = {"stage": "new", "value": 10000, "close_date": date(2026, 12, 1), **values}
        with db.writing() as conn:
            return rules.add_deal(conn, {"name": name, **row}, today=TODAY, now=NOW, by=None)

    def activity(self, **values: Any) -> int:
        row = {"type": "note", "description": "Spoke to them", "occurred_at": NOW, **values}
        with db.writing() as conn:
            return db.inserted_id(conn.execute(insert(activities).values(**row)))


@pytest.fixture
def make(database) -> Make:
    return Make()


@pytest.fixture
def deal_row(database):
    def read(deal_id: int):
        with db.reading() as conn:
            return conn.execute(select(deals).where(deals.c.id == deal_id)).one()

    return read


@pytest.fixture
def contact_row(database):
    def read(contact_id: int):
        with db.reading() as conn:
            return conn.execute(select(contacts).where(contacts.c.id == contact_id)).one()

    return read


@pytest.fixture
def api(database) -> Iterator[TestClient]:
    """The API on a fresh database, signed in as Dana, with today and now fixed."""
    from accountable.main import app

    app.dependency_overrides[db.local_today] = lambda: TODAY
    app.dependency_overrides[db.utc_now] = lambda: NOW
    yield TestClient(app, base_url="http://localhost", headers=signed_in())
    app.dependency_overrides.clear()
