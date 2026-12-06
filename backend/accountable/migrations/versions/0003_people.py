"""People: who added each record and who last changed it, and row level security.

Supabase's Data API can see every table, alembic_version included, so each gets
row level security with no policies, which leaves the rows to the backend alone.

Revision ID: 0003
Revises: 0002
"""

import sqlalchemy as sa
from alembic import op

from accountable import db

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None

RECORDS = ["organizations", "contacts", "deals", "activities"]
EVERY_TABLE = [*RECORDS, "stage_changes", "users", "alembic_version"]
WHO = ["created_by", "updated_by"]


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Text(), nullable=False),
        sa.Column("email", sa.Text(), nullable=False),
        sa.Column("display_name", sa.Text(), nullable=True),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_users")),
    )
    for table in RECORDS:
        # SQLite adds a foreign key by rebuilding the table, which must keep its ids from being reused.
        with op.batch_alter_table(table, table_kwargs=db.TABLE_OPTIONS) as batch_op:
            for column in WHO:
                batch_op.add_column(sa.Column(column, sa.Text(), nullable=True))
                batch_op.create_foreign_key(batch_op.f(f"fk_{table}_{column}_users"), "users", [column], ["id"])
                batch_op.create_index(batch_op.f(f"ix_{table}_{column}"), [column], unique=False)
    for table in EVERY_TABLE:
        db.enable_row_level_security(table)


def downgrade() -> None:
    for table in RECORDS:
        with op.batch_alter_table(table, table_kwargs=db.TABLE_OPTIONS) as batch_op:
            for column in WHO:
                batch_op.drop_index(batch_op.f(f"ix_{table}_{column}"))
                batch_op.drop_constraint(batch_op.f(f"fk_{table}_{column}_users"), type_="foreignkey")
                batch_op.drop_column(column)
    op.drop_table("users")
