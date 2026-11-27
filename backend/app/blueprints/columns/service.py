"""Column logic (R6). Only board Admins may manage columns (R19.4, BE-09)."""
from app.errors import BadRequestError
from app.extensions import db
from app.models import COLORS, BoardColumn, Card, utcnow
from app.utils.ordering import has_collision, next_order, rebalance
from app.utils.permissions import require_admin, require_column_admin


def _sorted_columns(board_id):
    return (BoardColumn.active()
            .filter_by(board_id=board_id)
            .order_by(BoardColumn.order, BoardColumn.created_at)
            .all())


def create_column(board_id, user_id, name):
    """Append the column at the end of the board: 1024 for the first, then max + 1024 (DB-03).

    It takes the next colour in COLORS, counted over the board's active columns (R20.7).
    """
    require_admin(board_id, user_id)
    existing = BoardColumn.active().filter_by(board_id=board_id).count()
    column = BoardColumn(board_id=board_id, name=name,
                         order=next_order(BoardColumn, board_id=board_id),
                         color=COLORS[existing % len(COLORS)])
    db.session.add(column)
    db.session.commit()
    return column


def update_column(column_id, user_id, data):
    """Rename and/or recolour a column. Admin only (R6.2, R20.7)."""
    column, _ = require_column_admin(column_id, user_id)
    for field in ("name", "color"):
        if field in data:
            setattr(column, field, data[field])
    db.session.commit()
    return column


def delete_column(column_id, user_id):
    """Soft-delete the column and its cards in one transaction (DB-06)."""
    column, _ = require_column_admin(column_id, user_id)
    now = utcnow()
    (Card.active()
        .filter(Card.column_id == column.id)
        .update({Card.deleted_at: now}, synchronize_session=False))
    column.deleted_at = now
    db.session.commit()
    return column.id


def reorder_columns(board_id, user_id, items):
    """Save new FLOAT orders for one or more columns on the board (R6.4, R6.5).

    Every id must be an active column on this board, otherwise nothing is saved (400).
    If two columns end up within MIN_GAP of each other, the board's columns are
    renumbered to 1024, 2048, ... in the same transaction (DB-04).
    """
    require_admin(board_id, user_id)
    wanted = {str(item["id"]): item["order"] for item in items}

    columns = (BoardColumn.active()
               .filter(BoardColumn.board_id == board_id, BoardColumn.id.in_(wanted))
               .all())
    if len(columns) != len(wanted):
        raise BadRequestError("Every column must belong to this board")

    for column in columns:
        column.order = wanted[column.id]
    db.session.flush()

    ordered = _sorted_columns(board_id)
    if has_collision([c.order for c in ordered]):
        rebalance(ordered)
    db.session.commit()
    return ordered
