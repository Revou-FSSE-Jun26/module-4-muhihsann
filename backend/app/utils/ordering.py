"""FLOAT order strategy shared by columns and cards (DB-03, DB-04, design 4)."""
from sqlalchemy import func

from app.extensions import db

STEP = 1024.0
MIN_GAP = 1e-6


def next_order(model, **filters):
    """Order for a new row appended at the end: max + STEP, or STEP when empty."""
    current_max = (
        db.session.query(func.max(model.order))
        .filter(model.deleted_at.is_(None))
        .filter_by(**filters)
        .scalar()
    )
    return STEP if current_max is None else current_max + STEP


def needs_rebalance(new_order, other_orders):
    """True if new_order sits within MIN_GAP of any sibling's order."""
    return any(abs(new_order - other) < MIN_GAP for other in other_orders)


def has_collision(sorted_orders):
    """True if any two neighbours in an already-sorted list are closer than MIN_GAP."""
    return any(b - a < MIN_GAP for a, b in zip(sorted_orders, sorted_orders[1:]))


def rebalance(rows):
    """Renumber rows (already in their final sequence) to STEP, 2*STEP, ...

    Returns [{"id", "order"}] so the client can update its state.
    """
    for index, row in enumerate(rows, start=1):
        row.order = index * STEP
    return [{"id": row.id, "order": row.order} for row in rows]
