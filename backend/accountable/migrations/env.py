from alembic import context

from accountable import auth  # noqa: F401  (registers users on the metadata)
from accountable.crm import tables  # noqa: F401  (registers the tables on the metadata)
from accountable.db import metadata

config = context.config

# Batch mode is on because SQLite can only make most table changes by rebuilding the table.
if context.is_offline_mode():
    # Writes the SQL out instead of running it, so a test can read what Postgres would be sent.
    context.configure(
        dialect_name=config.attributes.get("dialect_name", "postgresql"),
        target_metadata=metadata,
        literal_binds=True,
        render_as_batch=True,
    )
else:
    # db.py hands over an open connection and owns its transaction.
    context.configure(connection=config.attributes["connection"], target_metadata=metadata, render_as_batch=True)

with context.begin_transaction():
    context.run_migrations()
