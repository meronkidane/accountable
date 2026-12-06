import os
import sqlite3
from collections.abc import Iterator
from pathlib import Path
from typing import cast

import pytest
from conftest import database_refusal, sqlite_url
from sqlalchemy import Connection, func, insert, select

from accountable import db
from accountable.crm.tables import contacts, organizations


def count(table) -> int:
    with db.reading() as conn:
        return conn.execute(select(func.count()).select_from(table)).scalar_one()


def add_one(conn) -> None:
    conn.execute(insert(organizations).values(name="Filled"))


@pytest.fixture
def no_database(tmp_path, monkeypatch) -> Iterator[Path]:
    path = tmp_path / "nested" / "folder" / "accountable.db"
    monkeypatch.setenv("DATABASE_URL", sqlite_url(path))
    db.dispose()
    yield path
    db.dispose()


def restart() -> None:
    db.dispose()


def test_foreign_keys_are_on_for_every_connection(database):
    connections = [db.engine().connect() for _ in range(3)]
    try:
        for connection in connections:
            raw = connection.connection.driver_connection
            assert isinstance(raw, sqlite3.Connection)
            assert raw.getconfig(sqlite3.SQLITE_DBCONFIG_ENABLE_FKEY) is True
    finally:
        for connection in connections:
            connection.close()


def test_a_new_database_fills_itself(no_database):
    assert db.prepare_database(add_one) is True
    assert no_database.exists()
    assert count(organizations) == 1


def test_an_existing_database_is_not_filled(no_database):
    db.prepare_database(add_one)
    assert db.prepare_database(add_one) is False
    assert count(organizations) == 1


def test_an_emptied_database_stays_empty_after_a_restart(no_database):
    db.prepare_database(add_one)
    with db.writing() as conn:
        conn.execute(organizations.delete())

    restart()
    db.prepare_database(add_one)

    assert count(organizations) == 0


def test_an_interrupted_first_start_leaves_no_half_built_file(no_database):
    def fail(conn):
        add_one(conn)
        raise RuntimeError("stopped partway")

    with pytest.raises(RuntimeError):
        db.prepare_database(fail)

    assert not no_database.exists()
    assert list(no_database.parent.iterdir()) == []

    assert db.prepare_database(add_one) is True
    assert count(organizations) == 1


def test_a_leftover_building_file_is_replaced(no_database):
    no_database.parent.mkdir(parents=True)
    leftover = no_database.with_name("accountable.building.db")
    leftover.write_bytes(b"half a database")

    assert db.prepare_database(add_one) is True
    assert not leftover.exists()
    assert count(organizations) == 1


def test_the_default_path_does_not_depend_on_the_current_folder(tmp_path, monkeypatch):
    monkeypatch.delenv("DATABASE_URL")
    first = db.database_path()
    monkeypatch.chdir(tmp_path)
    assert db.database_path() == first
    assert first == db.ROOT / "data" / "accountable.db"


def test_the_setting_picks_the_database(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", sqlite_url(tmp_path / "other.db"))
    assert db.database_path() == (tmp_path / "other.db").resolve()
    assert db.is_local_sqlite()


def test_a_relative_sqlite_path_is_read_from_the_project_root(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "sqlite:///data/accountable.db")
    monkeypatch.chdir(tmp_path)
    assert db.database_path() == db.ROOT / "data" / "accountable.db"


@pytest.mark.parametrize("scheme", ["postgresql", "postgres", "postgresql+psycopg"])
def test_a_postgres_address_uses_psycopg_and_checks_each_connection(monkeypatch, scheme):
    monkeypatch.setenv("DATABASE_URL", f"{scheme}://someone:secret@db.invalid:5432/postgres")
    db.dispose()
    made = db.engine()  # Nothing connects until it's used.
    try:
        assert db.is_postgres()
        assert not db.is_local_sqlite()
        assert made.dialect.name == "postgresql"
        assert made.dialect.driver == "psycopg"
        assert made.pool._pre_ping
    finally:
        db.dispose()


@pytest.mark.parametrize("setting", ["sqlite://", "sqlite:///:memory:", "postgresql://db.invalid/postgres"])
def test_only_a_sqlite_file_is_local(monkeypatch, setting):
    monkeypatch.setenv("DATABASE_URL", setting)
    assert not db.is_local_sqlite()


def test_lower_folds_accented_capitals_as_postgres_does(database):
    with db.reading() as conn:
        assert conn.scalar(select(func.lower("ÉMILE ÅSTRÖM Ñ"))) == "émile åström ñ"
        assert conn.scalar(select(func.lower(None))) is None


def test_data_survives_a_restart(no_database):
    db.prepare_database(lambda conn: None)
    with db.writing() as conn:
        conn.execute(insert(contacts).values(name="Sam Carter", status="lead"))

    restart()
    db.prepare_database(lambda conn: None)

    assert count(contacts) == 1


def test_writes_go_one_at_a_time(database):
    assert not db._write_lock.locked()
    with db.writing():
        assert db._write_lock.locked()
    assert not db._write_lock.locked()


def test_the_test_run_never_points_at_real_data():
    assert database_refusal(os.environ["DATABASE_URL"]) is None
    assert not db.database_path().is_relative_to((db.ROOT / "data").resolve())


@pytest.mark.parametrize(
    "setting",
    [
        None,
        "",
        "postgresql://postgres.abc:secret@aws-0-eu-west-1.pooler.supabase.com:5432/postgres",
        "postgres://someone@localhost/accountable",
        "sqlite://",
        "sqlite:///:memory:",
        "sqlite:///data/accountable.db",
        f"sqlite:///{db.ROOT / 'data' / 'other.db'}",
        f"sqlite:///{db.ROOT / 'data' / '..' / 'data' / 'accountable.db'}",
        "not a database address",
    ],
)
def test_the_guard_refuses_anything_but_a_sqlite_file_outside_the_data_folder(setting):
    assert database_refusal(setting) is not None


def test_the_guard_accepts_a_sqlite_file_elsewhere(tmp_path):
    assert database_refusal(sqlite_url(tmp_path / "test.db")) is None


class RecordingConnection:
    def __init__(self, dialect) -> None:
        self.dialect = dialect
        self.sent: list[str] = []

    def execute(self, statement) -> None:
        self.sent.append(str(statement.compile(dialect=self.dialect)))


def test_on_postgres_a_write_also_waits_for_other_copies_of_the_app():
    from sqlalchemy.dialects import postgresql, sqlite

    on_postgres, on_sqlite = RecordingConnection(postgresql.dialect()), RecordingConnection(sqlite.dialect())
    db._wait_for_other_writers(cast(Connection, on_postgres))
    db._wait_for_other_writers(cast(Connection, on_sqlite))
    assert len(on_postgres.sent) == 1 and "pg_advisory_xact_lock" in on_postgres.sent[0]
    assert on_sqlite.sent == []
