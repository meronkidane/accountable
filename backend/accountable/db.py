"""How the database is stored. Code that differs between SQLite and Postgres stays in this file."""

import os
import sqlite3
import threading
from collections.abc import Callable, Generator
from contextlib import contextmanager
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any

from alembic import command, op
from alembic.config import Config
from sqlalchemy import (
    DDL,
    URL,
    BigInteger,
    Connection,
    CursorResult,
    Engine,
    Integer,
    MetaData,
    create_engine,
    event,
    func,
    inspect,
    make_url,
    select,
)

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_URL = "sqlite:///data/accountable.db"
MIGRATIONS = Path(__file__).parent / "migrations"

metadata = MetaData(
    naming_convention={
        "ix": "ix_%(table_name)s_%(column_0_N_name)s",
        "ck": "ck_%(table_name)s_%(constraint_name)s",
        "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
        "pk": "pk_%(table_name)s",
    }
)

# Every table with a numbered id gets these. SQLite would otherwise give the newest
# record's id to the next one after a delete, so an old address could open a
# different record. Postgres never reuses an id.
TABLE_OPTIONS: dict[str, Any] = {"sqlite_autoincrement": True}

# Ids, values and positions. Postgres's INTEGER stops at about 2.1 billion. On
# SQLite it stays INTEGER, which is already 64-bit there, because only an INTEGER
# primary key can use AUTOINCREMENT.
BigId = BigInteger().with_variant(Integer(), "sqlite")

# Any number would do, as long as nothing else using the database takes it.
_WRITE_LOCK_KEY = 4_142_617_423

# FastAPI runs requests on separate threads, and renumbering a column reads it
# before writing it, so all writes go one at a time.
_write_lock = threading.Lock()
_engine: Engine | None = None


def utc_now() -> datetime:
    """The time in UTC, with no zone attached, which is how both databases store it."""
    return datetime.now(UTC).replace(tzinfo=None)


def local_today() -> date:
    return date.today()


def database_url() -> URL:
    """DATABASE_URL, or the local file. A relative SQLite path is read from the project root."""
    url = make_url(os.environ.get("DATABASE_URL") or DEFAULT_URL)
    if url.get_backend_name() in ("postgres", "postgresql"):
        # Supabase's address says postgresql://, which SQLAlchemy reads as psycopg2.
        return url.set(drivername="postgresql+psycopg")
    if url.get_backend_name() == "sqlite" and url.database and url.database != ":memory:":
        return url.set(database=str((ROOT / url.database).resolve()))
    return url


def is_local_sqlite() -> bool:
    url = database_url()
    return url.get_backend_name() == "sqlite" and bool(url.database) and url.database != ":memory:"


def is_postgres() -> bool:
    return database_url().get_backend_name() == "postgresql"


def database_path() -> Path:
    """The SQLite file. Only for a local database."""
    assert is_local_sqlite(), "Only a local SQLite database has a file"
    return Path(database_url().database or "")


def _lower(value: object) -> str | None:
    return None if value is None else str(value).lower()


def _sqlite_engine(path: Path, *, foreign_keys: bool = True, **connect_args: object) -> Engine:
    made = create_engine(URL.create("sqlite", database=str(path)), connect_args={"timeout": 30, **connect_args})

    @event.listens_for(made, "connect")
    def set_up(connection: sqlite3.Connection, _record: object) -> None:
        connection.setconfig(sqlite3.SQLITE_DBCONFIG_ENABLE_FKEY, foreign_keys)
        # SQLite's own lower() folds only A to Z. Python's folds É to é, as Postgres does.
        connection.create_function("lower", 1, _lower, deterministic=True)

    return made


def _postgres_engine(url: URL) -> Engine:
    # Supabase's pooler drops idle connections, so each is checked before it's used.
    return create_engine(url, pool_pre_ping=True)


def engine() -> Engine:
    global _engine
    if _engine is None:
        _engine = _postgres_engine(database_url()) if is_postgres() else _sqlite_engine(database_path())
    return _engine


def dispose() -> None:
    """Close every connection, so the next use opens the current DATABASE_URL."""
    global _engine
    if _engine is not None:
        _engine.dispose()
        _engine = None


def _wait_for_other_writers(connection: Connection) -> None:
    """On Postgres, Render and someone's npm run dev can share the database, so a
    write also waits for the other's. The lock ends with the transaction."""
    if connection.dialect.name == "postgresql":
        connection.execute(select(func.pg_advisory_xact_lock(_WRITE_LOCK_KEY)))


@contextmanager
def reading() -> Generator[Connection]:
    with engine().connect() as connection:
        yield connection


@contextmanager
def writing() -> Generator[Connection]:
    """One transaction, with every other write waiting for it."""
    with _write_lock, engine().begin() as connection:
        _wait_for_other_writers(connection)
        yield connection


def inserted_id(result: CursorResult[Any]) -> int:
    """The id of the one row an insert just added."""
    key = result.inserted_primary_key
    assert key is not None, "Only a single-row insert has an inserted id"
    return key[0]


def migrating_sqlite() -> bool:
    """For a migration: whether it's running on SQLite, online or written out as SQL."""
    return op.get_context().dialect.name == "sqlite"


def enable_row_level_security(table: str) -> None:
    """For a migration. Supabase's Data API lets anyone with the publishable key reach
    a table without it. With it on and no policies, only the backend's own connection
    can. SQLite has no such thing."""
    if not migrating_sqlite():
        op.execute(DDL(f'ALTER TABLE "{table}" ENABLE ROW LEVEL SECURITY'))


def migration_config() -> Config:
    config = Config()
    config.set_main_option("script_location", str(MIGRATIONS).replace("%", "%%"))
    return config


def _upgrade_on(connection: Connection, revision: str = "head") -> None:
    config = migration_config()
    config.attributes["connection"] = connection
    command.upgrade(config, revision)


def _upgrade(path: Path, revision: str = "head") -> None:
    """Runs the migrations on a SQLite file in one transaction, so one that stops
    partway changes nothing.

    SQLite makes most table changes by rebuilding the table. Foreign keys stay off
    meanwhile, because dropping the old table with them on would run its delete
    rules, blanking links and deleting activities. Autocommit off is what puts
    those table changes inside the transaction.
    """
    migrating = _sqlite_engine(path, foreign_keys=False, autocommit=False)
    try:
        with migrating.begin() as connection:
            _upgrade_on(connection, revision)
    finally:
        migrating.dispose()


def _prepare_sqlite(fill_new: Callable[[Connection], None]) -> bool:
    """ "New" means the file isn't there, so an emptied database stays empty. A new
    one is built under a temporary name and renamed once it's finished, so a first
    start that's interrupted leaves nothing that looks like a database."""
    path = database_path()
    path.parent.mkdir(parents=True, exist_ok=True)

    if path.exists():
        _upgrade(path)
        return False

    building = path.with_name(f"{path.stem}.building{path.suffix}")
    building.unlink(missing_ok=True)
    building.with_name(f"{building.name}-journal").unlink(missing_ok=True)

    target = _sqlite_engine(building)
    try:
        _upgrade(building)
        with target.begin() as connection:
            fill_new(connection)
    except BaseException:
        target.dispose()
        building.unlink(missing_ok=True)
        raise
    target.dispose()
    os.replace(building, path)
    return True


def _prepare_postgres(fill_new: Callable[[Connection], None]) -> bool:
    """ "New" means the migrations have never run there. Building and filling happen
    in one transaction, under the write lock, so an interrupted first start leaves
    no tables, and two first starts can't both fill it."""
    with _write_lock, engine().begin() as connection:
        _wait_for_other_writers(connection)
        new = not inspect(connection).has_table("alembic_version")
        _upgrade_on(connection)
        if new:
            fill_new(connection)
    return new


def prepare_database(fill_new: Callable[[Connection], None]) -> bool:
    """Bring the database up to date, building and filling it first if it's new.

    Returns True if the database was just built.
    """
    return _prepare_postgres(fill_new) if is_postgres() else _prepare_sqlite(fill_new)
