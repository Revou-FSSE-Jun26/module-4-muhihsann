"""Card logic (R7, R8, R13, R19).

Any board member may create and move cards. Editing details and deleting need Admin (BE-09).
"""
from sqlalchemy import and_, case, func
from sqlalchemy.orm import contains_eager, selectinload

from app.blueprints.activity.service import record_activity
from app.blueprints.notifications.service import notify
from app.errors import BadRequestError
from app.extensions import db
from app.models import (
    CARD_ASSIGNED,
    CARD_COMPLETED,
    CARD_CREATED,
    CARD_MOVED,
    Board,
    BoardColumn,
    BoardMember,
    Card,
    TimeEntry,
    User,
    utcnow,
)
from app.utils.counts import attach_comment_counts
from app.utils.dates import week_start
from app.utils.ordering import has_collision, next_order, rebalance
from app.utils.permissions import (
    get_membership,
    require_card_admin,
    require_card_member,
    require_column_member,
    require_member,
)


def _require_assignee_on_board(assignee_id, board_id):
    """R7.4: the assignee must be an active member of the card's board."""
    if get_membership(board_id, assignee_id) is None:
        raise BadRequestError("Assignee must be a member of this board",
                              {"assignee_id": ["Not a member of this board."]})


def _notify_assigned(card, assignee_id, actor_id, board_id):
    actor = db.session.get(User, actor_id)
    notify(assignee_id, CARD_ASSIGNED, f"{actor.name} assigned you to {card.title}",
           board_id=board_id, card_id=card.id, actor_id=actor_id)


# --- My Tasks ------------------------------------------------------------------

def list_my_cards(user_id):
    """Cards assigned to the user on boards they still belong to (R13.1).

    Returns [(card, board_id, board_name, column_name)] sorted by board, then column, then card.
    """
    rows = (
        Card.active()
        .join(BoardColumn, BoardColumn.id == Card.column_id)
        .join(Board, Board.id == BoardColumn.board_id)
        .join(BoardMember, BoardMember.board_id == Board.id)
        .filter(
            Card.assignee_id == user_id,
            BoardColumn.deleted_at.is_(None),
            Board.deleted_at.is_(None),
            BoardMember.user_id == user_id,
            BoardMember.deleted_at.is_(None),
        )
        # The joined column and board fill card.column and card.column.board, so card.code
        # needs no extra query per card.
        .options(selectinload(Card.assignee), contains_eager(Card.column).contains_eager(BoardColumn.board))
        .add_columns(Board.id, Board.name, BoardColumn.name)
        .order_by(Board.name, BoardColumn.order, Card.order)
        .all()
    )
    attach_comment_counts(row[0] for row in rows)
    return rows


# --- create / update / delete --------------------------------------------------

def create_card(column_id, user_id, data):
    """Append the card at the end of the column: 1024 for the first, then max + 1024 (DB-03)."""
    column, _ = require_column_member(column_id, user_id)
    assignee_id = str(data["assignee_id"]) if data["assignee_id"] else None
    if assignee_id:
        _require_assignee_on_board(assignee_id, column.board_id)

    card = Card(
        column_id=column.id,
        title=data["title"],
        description=data["description"],
        priority=data["priority"],
        due_date=data["due_date"],
        assignee_id=assignee_id,
        created_by=user_id,
        order=next_order(Card, column_id=column.id),
    )
    db.session.add(card)
    db.session.flush()
    if assignee_id:
        _notify_assigned(card, assignee_id, user_id, column.board_id)
    record_activity(column.board_id, user_id, CARD_CREATED, card, f"{card.code} {card.title}")
    db.session.commit()
    return card


def update_card(card_id, user_id, data):
    """Edit card details. Admin only (R7.2, R19.3)."""
    card, column, _ = require_card_admin(card_id, user_id)

    for field in ("title", "description", "priority", "due_date"):
        if field in data:
            setattr(card, field, data[field])

    if "assignee_id" in data:
        new_assignee = str(data["assignee_id"]) if data["assignee_id"] else None
        if new_assignee != card.assignee_id:
            if new_assignee:
                _require_assignee_on_board(new_assignee, column.board_id)
                _notify_assigned(card, new_assignee, user_id, column.board_id)
            card.assignee_id = new_assignee

    if "is_completed" in data:
        # R7.3: keep the original time if the card is already complete.
        if data["is_completed"]:
            if card.completed_at is None:
                record_activity(column.board_id, user_id, CARD_COMPLETED, card, card.code)
            card.completed_at = card.completed_at or utcnow()
        else:
            card.completed_at = None

    db.session.commit()
    return card


def delete_card(card_id, user_id):
    """Soft-delete a card. Admin only (R7.5, R19.3)."""
    card, _, _ = require_card_admin(card_id, user_id)
    card.soft_delete()
    db.session.commit()
    return card.id


# --- move (drag-and-drop) ------------------------------------------------------

def move_card(card_id, user_id, data):
    """Move a card to (column_id, order) on the same board (R8.1, R8.3, R8.7).

    The client computes order as the midpoint of the new neighbours (design 4).
    If the card lands within MIN_GAP of a neighbour, the target column is
    renumbered to 1024, 2048, ... in the same transaction (DB-04).
    Returns (card, rebalanced) where rebalanced is [] or [{"id", "order"}].
    """
    card, current_column, _ = require_card_member(card_id, user_id)
    target = BoardColumn.active().filter_by(id=str(data["column_id"])).first()
    if target is None or target.board_id != current_column.board_id:
        raise BadRequestError("Target column must be on the same board",
                              {"column_id": ["Not a column on this board."]})

    if target.id != current_column.id:
        record_activity(current_column.board_id, user_id, CARD_MOVED, card, f"{card.code} to {target.name}")
    card.column_id = target.id
    card.order = data["order"]
    db.session.flush()

    siblings = (Card.active()
                .filter_by(column_id=target.id)
                .order_by(Card.order, Card.created_at)
                .all())
    rebalanced = rebalance(siblings) if has_collision([c.order for c in siblings]) else []
    db.session.commit()
    return card, rebalanced


# --- calendar (R24) -------------------------------------------------------------

def list_calendar(user_id, start, end, board_id=None):
    """Active cards due between start and end (inclusive) on the user's boards (R24.1).

    Returns [(card, board_id, board_name, column_name, column_color)] sorted by due date.
    """
    if board_id is not None:
        require_member(str(board_id), user_id)  # 404 or 403 (R24.2)
    query = (
        Card.active()
        .join(BoardColumn, BoardColumn.id == Card.column_id)
        .join(Board, Board.id == BoardColumn.board_id)
        .join(BoardMember, BoardMember.board_id == Board.id)
        .filter(
            Card.due_date.isnot(None),
            Card.due_date >= start,
            Card.due_date <= end,
            BoardColumn.deleted_at.is_(None),
            Board.deleted_at.is_(None),
            BoardMember.user_id == user_id,
            BoardMember.deleted_at.is_(None),
        )
    )
    if board_id is not None:
        query = query.filter(Board.id == str(board_id))
    rows = (query
            .options(selectinload(Card.assignee), contains_eager(Card.column).contains_eager(BoardColumn.board))
            .add_columns(Board.id, Board.name, BoardColumn.name, BoardColumn.color)
            .order_by(Card.due_date, Board.name, Card.order)
            .all())
    attach_comment_counts(row[0] for row in rows)
    return rows


# --- time tracking (R21) --------------------------------------------------------

def log_time(card_id, user_id, data):
    """Any board member may log their own time on a card (R21.1, R19.6)."""
    card, _, _ = require_card_member(card_id, user_id)
    entry = TimeEntry(card_id=card.id, user_id=user_id, minutes=data["minutes"], note=data["note"])
    db.session.add(entry)
    db.session.commit()
    return entry


def list_time(card_id, user_id, now=None):
    """The card's entries newest first, with totals computed by SQL (R21.3, DB-11)."""
    card, _, _ = require_card_member(card_id, user_id)
    since = week_start(now or utcnow())
    items = (TimeEntry.active()
             .filter_by(card_id=card.id)
             .options(selectinload(TimeEntry.author))
             .order_by(TimeEntry.logged_at.desc(), TimeEntry.id.desc())
             .all())
    total, mine = (
        db.session.query(
            func.coalesce(func.sum(TimeEntry.minutes), 0),
            func.coalesce(func.sum(case(
                (and_(TimeEntry.user_id == user_id, TimeEntry.logged_at >= since), TimeEntry.minutes),
                else_=0)), 0),
        )
        .filter(TimeEntry.card_id == card.id, TimeEntry.deleted_at.is_(None))
        .one()
    )
    return {"items": items, "total_minutes": total, "my_week_minutes": mine}
