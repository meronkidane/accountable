"""Who is signed in, checked on every API request.

The browser signs in with Supabase Auth and sends its access token. The token is
accepted only if it's signed with one of the keys Supabase publishes, hasn't
expired, and is for a signed-in person, and the person is taken from it and
nothing else in the request.
"""

import logging
import os
from dataclasses import dataclass
from typing import Annotated, Any

import jwt
from fastapi import Depends, HTTPException, Request
from sqlalchemy import Column, ColumnElement, FromClause, Table, Text, func, insert, select, update

from accountable import db

SIGNED_OUT = "Sign in to continue."
NO_KEYS = (
    "Supabase published no signing keys, so nobody could sign in. In Supabase's dashboard, "
    "under Project Settings, JWT Keys, start using the asymmetric signing keys."
)
# Supabase has stored the dashboard's Display name under each of these at different times.
NAME_CLAIMS = ("display_name", "full_name", "name")

log = logging.getLogger(__name__)

# Nobody is ever deleted from here, so a record keeps the name of whoever added it.
users = Table(
    "users",
    db.metadata,
    Column("id", Text, primary_key=True),
    Column("email", Text, nullable=False),
    Column("display_name", Text),
)


def with_names(table: Table, joined: FromClause | None = None) -> tuple[FromClause, list[ColumnElement]]:
    """Joins users twice onto a record table, for `created_by_name` and `updated_by_name`:
    each a display name, or the email if there's none, or null for sample data."""
    creator, changer = users.alias(), users.alias()
    joined = (table if joined is None else joined).outerjoin(creator, table.c.created_by == creator.c.id)
    joined = joined.outerjoin(changer, table.c.updated_by == changer.c.id)
    names = [
        func.coalesce(creator.c.display_name, creator.c.email).label("created_by_name"),
        func.coalesce(changer.c.display_name, changer.c.email).label("updated_by_name"),
    ]
    return joined, names


@dataclass(frozen=True)
class Person:
    id: str
    email: str
    display_name: str | None


class SignedOut(Exception):
    """The request has no valid sign-in."""


_keys: jwt.PyJWKClient | None = None
# Each person as last saved, so most requests write nothing.
_saved: dict[str, Person] = {}


def _signing_keys() -> jwt.PyJWKClient:
    global _keys
    if _keys is None:
        supabase = os.environ.get("SUPABASE_URL", "").rstrip("/")
        if not supabase:
            raise RuntimeError("SUPABASE_URL isn't set, so no sign-in can be checked.")
        _keys = jwt.PyJWKClient(f"{supabase}/auth/v1/.well-known/jwks.json", cache_keys=True)
    return _keys


def warm() -> None:
    """Fetches the signing keys at startup, so the first request doesn't wait for
    them and a project without any says so straight away."""
    try:
        _signing_keys().get_signing_keys()
    except jwt.PyJWKClientConnectionError as error:
        log.warning("Couldn't reach Supabase for its signing keys yet: %s", error)
    except jwt.PyJWTError as error:
        raise RuntimeError(NO_KEYS) from error


def _bearer_token(header: str | None) -> str:
    scheme, _, token = (header or "").partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise SignedOut
    return token.strip()


def _verified_claims(token: str) -> dict[str, Any]:
    try:
        key = _signing_keys().get_signing_key_from_jwt(token)
        claims = jwt.decode(
            token,
            key,
            algorithms=["ES256"],
            audience="authenticated",
            options={"require": ["exp", "sub", "aud"]},
        )
    except jwt.PyJWKClientConnectionError:
        raise
    except jwt.PyJWTError as error:
        raise SignedOut from error
    if claims.get("role") != "authenticated" or claims.get("is_anonymous") is True:
        raise SignedOut
    return claims


def _text(value: object) -> str | None:
    return (value.strip() or None) if isinstance(value, str) else None


def _person(claims: dict[str, Any]) -> Person:
    person_id, email = _text(claims.get("sub")), _text(claims.get("email"))
    if person_id is None or email is None:
        raise SignedOut
    details = claims.get("user_metadata")
    details = details if isinstance(details, dict) else {}
    names = (_text(details.get(claim)) for claim in NAME_CLAIMS)
    return Person(id=person_id, email=email, display_name=next((name for name in names if name), None))


def _save(person: Person) -> None:
    """Keeps the users table up to date, so a changed name shows on every record."""
    if _saved.get(person.id) == person:
        return
    values = {"email": person.email, "display_name": person.display_name}
    with db.writing() as conn:
        saved = conn.execute(select(users.c.email, users.c.display_name).where(users.c.id == person.id)).one_or_none()
        if saved is None:
            conn.execute(insert(users).values(id=person.id, **values))
        elif tuple(saved) != (person.email, person.display_name):
            conn.execute(update(users).where(users.c.id == person.id).values(**values))
    _saved[person.id] = person


def check(request: Request) -> Person:
    """The signed-in person, saved to users. Raises SignedOut if there isn't one."""
    person = _person(_verified_claims(_bearer_token(request.headers.get("authorization"))))
    _save(person)
    return person


def current_user(request: Request) -> Person:
    """For routes. The middleware has already checked the sign-in and kept the person."""
    person = getattr(request.state, "person", None)
    if person is None:
        raise HTTPException(401, SIGNED_OUT)
    return person


SignedIn = Annotated[Person, Depends(current_user)]
