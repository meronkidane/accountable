"""Resetting the data: `uv run python -m backend.seed [--large]`, which `npm run seed` calls (RUN-5)."""

import argparse
import sys
import time

from sqlalchemy import Engine, delete, insert

from backend.core import settings
from backend.core.db import make_engine, metadata
from backend.sales.seed import large, sample
from backend.sales.tables import ALL_TABLES

DATASETS = {"sample": sample.build, "large": large.build, "empty": lambda: {}}


def reset(engine: Engine, dataset: str = "sample") -> None:
    """Empties every table and fills it again, in one transaction. Works while the app runs."""
    data = DATASETS[dataset]()
    metadata.create_all(engine)
    with engine.begin() as conn:
        for table in ALL_TABLES:
            conn.execute(delete(table))
        for table in reversed(ALL_TABLES):
            rows = data.get(table.name)
            if rows:
                conn.execute(insert(table), rows)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Replace all Accountable data with the sample data.")
    parser.add_argument("--large", action="store_true", help="Load the large dataset instead")
    args = parser.parse_args(argv)
    path = settings.db_path()
    started = time.perf_counter()
    engine = make_engine(path)
    reset(engine, "large" if args.large else "sample")
    engine.dispose()
    seconds = time.perf_counter() - started
    print(f"Loaded the {'large' if args.large else 'sample'} data into {path} in {seconds:.1f} seconds.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
