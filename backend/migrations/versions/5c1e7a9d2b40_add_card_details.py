"""add card details: board key and counter, card number and due date, column colour, urgent priority

Written by hand (DB-10): autogenerate cannot backfill existing rows or change a CHECK
constraint. New NOT NULL columns are added as nullable, backfilled, then tightened.

Revision ID: 5c1e7a9d2b40
Revises: 82ab8a7b2933
Create Date: 2026-11-13
"""
import re

import sqlalchemy as sa
from alembic import op

revision = "5c1e7a9d2b40"
down_revision = "82ab8a7b2933"
branch_labels = None
depends_on = None

COLORS = ("gray", "pink", "green", "peach", "blue", "violet")


def _board_key(name):
    # Same rule as app.models.board.board_key; copied so the migration never changes
    # if that function changes later.
    words = (name or "").split()
    letters = re.sub(r"[^A-Za-z]", "", words[0] if words else "").upper()
    if not letters:
        letters = re.sub(r"[^A-Za-z]", "", name or "").upper()
    return letters[:3].ljust(3, "X") if letters else "BRD"


def upgrade():
    with op.batch_alter_table("boards") as batch:
        batch.add_column(sa.Column("key", sa.String(length=5), nullable=True))
        batch.add_column(sa.Column("card_seq", sa.Integer(), nullable=False, server_default="0"))
    with op.batch_alter_table("columns") as batch:
        batch.add_column(sa.Column("color", sa.String(length=10), nullable=False, server_default="gray"))
    with op.batch_alter_table("cards") as batch:
        batch.add_column(sa.Column("number", sa.Integer(), nullable=True))
        batch.add_column(sa.Column("due_date", sa.Date(), nullable=True))
        batch.create_index("ix_cards_due_date", ["due_date"], unique=False)

    # Backfill, board by board: key from the name, cards numbered by creation time
    # (deleted cards included, so their numbers are never handed out again), and
    # column colours in board order.
    conn = op.get_bind()
    boards = conn.execute(sa.text("SELECT id, name FROM boards")).fetchall()
    for board_id, name in boards:
        card_ids = conn.execute(sa.text(
            "SELECT cards.id FROM cards JOIN columns ON columns.id = cards.column_id "
            "WHERE columns.board_id = :b ORDER BY cards.created_at, cards.id"), {"b": board_id}).scalars().all()
        for number, card_id in enumerate(card_ids, start=1):
            conn.execute(sa.text("UPDATE cards SET number = :n WHERE id = :id"), {"n": number, "id": card_id})
        conn.execute(sa.text('UPDATE boards SET "key" = :k, card_seq = :s WHERE id = :id'),
                     {"k": _board_key(name), "s": len(card_ids), "id": board_id})

        column_ids = conn.execute(sa.text(
            'SELECT id FROM columns WHERE board_id = :b ORDER BY "order", created_at'), {"b": board_id}).scalars().all()
        for index, column_id in enumerate(column_ids):
            conn.execute(sa.text("UPDATE columns SET color = :c WHERE id = :id"),
                         {"c": COLORS[index % len(COLORS)], "id": column_id})

    with op.batch_alter_table("boards") as batch:
        batch.alter_column("key", existing_type=sa.String(length=5), nullable=False)
        batch.create_check_constraint("ck_boards_key_length", "length(key) BETWEEN 2 AND 5")
    with op.batch_alter_table("columns") as batch:
        batch.create_check_constraint(
            "ck_columns_color", "color IN ('gray', 'pink', 'green', 'peach', 'blue', 'violet')")
    with op.batch_alter_table("cards") as batch:
        batch.alter_column("number", existing_type=sa.Integer(), nullable=False)
        batch.drop_constraint("ck_cards_priority", type_="check")
        batch.create_check_constraint(
            "ck_cards_priority", "priority IN ('low', 'medium', 'high', 'urgent')")


def downgrade():
    conn = op.get_bind()
    # 'urgent' does not exist before this revision.
    conn.execute(sa.text("UPDATE cards SET priority = 'high' WHERE priority = 'urgent'"))
    with op.batch_alter_table("cards") as batch:
        batch.drop_constraint("ck_cards_priority", type_="check")
        batch.create_check_constraint("ck_cards_priority", "priority IN ('low', 'medium', 'high')")
        batch.drop_index("ix_cards_due_date")
        batch.drop_column("due_date")
        batch.drop_column("number")
    with op.batch_alter_table("columns") as batch:
        batch.drop_constraint("ck_columns_color", type_="check")
        batch.drop_column("color")
    with op.batch_alter_table("boards") as batch:
        batch.drop_constraint("ck_boards_key_length", type_="check")
        batch.drop_column("card_seq")
        batch.drop_column("key")
