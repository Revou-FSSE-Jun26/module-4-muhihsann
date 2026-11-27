"""Board and membership logic (R4, R5, R12)."""
from sqlalchemy import and_, func
from sqlalchemy.orm import selectinload, with_loader_criteria

from app.blueprints.activity.service import record_activity
from app.blueprints.companies.service import resolve_company_for_board
from app.blueprints.notifications.service import notify
from app.errors import BadRequestError, ConflictError, NotFoundError
from app.extensions import db
from app.models import (
    BOARD_MEMBER_ADDED,
    MEMBER_ADDED,
    ROLE_ADMIN,
    Board,
    BoardColumn,
    BoardMember,
    Card,
    User,
    utcnow,
)
from app.utils.counts import attach_comment_counts
from app.utils.permissions import require_admin, require_member


# --- boards --------------------------------------------------------------------

def create_board(user_id, name):
    """Create the board and make the creator its only admin. Returns (board, my_role, member_count)."""
    board = Board(name=name, owner_id=user_id)
    db.session.add(board)
    db.session.flush()
    db.session.add(BoardMember(board_id=board.id, user_id=user_id, role=ROLE_ADMIN))
    db.session.commit()
    return board, ROLE_ADMIN, 1


def list_boards(user_id):
    """Return [(board, my_role, member_count)] for the user's active boards, newest first."""
    # Aggregate subquery: the soft-delete filter is written inline, as in DB-11.
    member_counts = (
        db.session.query(BoardMember.board_id, func.count(BoardMember.id).label("member_count"))
        .filter(BoardMember.deleted_at.is_(None))
        .group_by(BoardMember.board_id)
        .subquery()
    )
    return (
        Board.active()
        .join(BoardMember, and_(
            BoardMember.board_id == Board.id,
            BoardMember.user_id == user_id,
            BoardMember.deleted_at.is_(None),
        ))
        .join(member_counts, member_counts.c.board_id == Board.id)
        .add_columns(BoardMember.role, member_counts.c.member_count)
        .order_by(Board.created_at.desc())
        .all()
    )


def get_board_detail(board_id, user_id):
    """Board with active columns and cards, each sorted by order, in a fixed number of queries (DB-12)."""
    _, membership = require_member(board_id, user_id)
    board = (
        Board.active()
        .filter_by(id=board_id)
        .options(
            selectinload(Board.columns).selectinload(BoardColumn.cards).selectinload(Card.assignee),
            with_loader_criteria(BoardColumn, BoardColumn.deleted_at.is_(None)),
            with_loader_criteria(Card, Card.deleted_at.is_(None)),
        )
        .execution_options(populate_existing=True)
        .one()
    )
    attach_comment_counts(card for column in board.columns for card in column.cards)  # one query (R20.5)
    return board, membership.role


def update_board(board_id, user_id, data):
    """Rename the board and/or change its card-code key. Admin only (R4.3, R20.1).

    Changing the key changes every card's code (WEB-12 -> WR-12) but never its number.
    """
    board, membership = require_admin(board_id, user_id)
    for field in ("name", "key"):
        if field in data:
            setattr(board, field, data[field])
    if "company_id" in data:
        board.company_id = resolve_company_for_board(data["company_id"], user_id)  # R27.4
    db.session.commit()
    return board, membership.role


def delete_board(board_id, user_id):
    """Soft-delete the board and its columns and cards in one transaction (DB-06)."""
    board, _ = require_admin(board_id, user_id)
    now = utcnow()
    column_ids = db.session.query(BoardColumn.id).filter(BoardColumn.board_id == board.id)
    (Card.active()
        .filter(Card.column_id.in_(column_ids))
        .update({Card.deleted_at: now}, synchronize_session=False))
    (BoardColumn.active()
        .filter(BoardColumn.board_id == board.id)
        .update({BoardColumn.deleted_at: now}, synchronize_session=False))
    board.deleted_at = now
    db.session.commit()
    return board.id


# --- members -------------------------------------------------------------------

def list_members(board_id, user_id):
    require_member(board_id, user_id)
    return (
        BoardMember.active()
        .filter_by(board_id=board_id)
        .options(selectinload(BoardMember.user))
        .order_by(BoardMember.created_at)
        .all()
    )


def add_member(board_id, actor_id, email, role):
    board, _ = require_admin(board_id, actor_id)
    user = User.active().filter_by(email=email).first()
    if user is None:
        raise NotFoundError("No registered user with that email")

    # Queries all rows, including soft-deleted ones, because the unique constraint covers them (DB-05).
    membership = BoardMember.query.filter_by(board_id=board.id, user_id=user.id).first()
    if membership is not None and membership.deleted_at is None:
        raise ConflictError("User is already a member of this board")

    if membership is None:
        membership = BoardMember(board_id=board.id, user_id=user.id, role=role)
        db.session.add(membership)
    else:
        membership.deleted_at = None
        membership.role = role

    actor = db.session.get(User, actor_id)
    notify(user.id, BOARD_MEMBER_ADDED, f"{actor.name} added you to {board.name}",
           board_id=board.id, actor_id=actor_id)
    record_activity(board.id, actor_id, MEMBER_ADDED, detail=user.name)
    db.session.commit()
    return membership


def _active_membership(board_id, user_id):
    membership = BoardMember.active().filter_by(board_id=board_id, user_id=user_id).first()
    if membership is None:
        raise NotFoundError("Member not found")
    return membership


def _admin_count(board_id):
    return BoardMember.active().filter_by(board_id=board_id, role=ROLE_ADMIN).count()


def _guard_last_admin(membership):
    if membership.role == ROLE_ADMIN and _admin_count(membership.board_id) <= 1:
        raise BadRequestError("A board must keep at least one admin")


def change_member_role(board_id, actor_id, target_user_id, role):
    require_admin(board_id, actor_id)
    membership = _active_membership(board_id, target_user_id)
    if role != ROLE_ADMIN:
        _guard_last_admin(membership)
    membership.role = role
    db.session.commit()
    return membership


def remove_member(board_id, actor_id, target_user_id):
    require_admin(board_id, actor_id)
    membership = _active_membership(board_id, target_user_id)
    _guard_last_admin(membership)
    membership.soft_delete()
    db.session.commit()
    return target_user_id
