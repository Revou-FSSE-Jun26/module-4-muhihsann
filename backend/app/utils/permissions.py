"""Load a row, walk up to its board, and check membership (BE-09, design 5.11).

Check order: 404 if the row or any parent is missing or soft-deleted, then 403 if
the user is not a member (or not an admin when one is required).
"""
from app.errors import ForbiddenError, NotFoundError
from app.models import ROLE_ADMIN, Board, BoardColumn, BoardMember, Card


def get_membership(board_id, user_id):
    return BoardMember.active().filter_by(board_id=board_id, user_id=user_id).first()


def require_member(board_id, user_id):
    """Return (board, membership) or raise 404/403."""
    board = Board.active().filter_by(id=board_id).first()
    if board is None:
        raise NotFoundError("Board not found")
    membership = get_membership(board_id, user_id)
    if membership is None:
        raise ForbiddenError("You are not a member of this board")
    return board, membership


def require_admin(board_id, user_id):
    board, membership = require_member(board_id, user_id)
    _ensure_admin(membership)
    return board, membership


def require_column_member(column_id, user_id):
    """Return (column, membership) for an active column on a board the user belongs to."""
    column = BoardColumn.active().filter_by(id=column_id).first()
    if column is None:
        raise NotFoundError("Column not found")
    _, membership = require_member(column.board_id, user_id)
    return column, membership


def require_card_member(card_id, user_id):
    """Return (card, column, membership) for an active card the user can access."""
    card = Card.active().filter_by(id=card_id).first()
    if card is None:
        raise NotFoundError("Card not found")
    column, membership = require_column_member(card.column_id, user_id)
    return card, column, membership


def _ensure_admin(membership):
    if membership.role != ROLE_ADMIN:
        raise ForbiddenError("Only board admins can do this")


def require_column_admin(column_id, user_id):
    """Like require_column_member, plus the Admin role (R19.4)."""
    column, membership = require_column_member(column_id, user_id)
    _ensure_admin(membership)
    return column, membership


def require_card_admin(card_id, user_id):
    """Like require_card_member, plus the Admin role (R19.3)."""
    card, column, membership = require_card_member(card_id, user_id)
    _ensure_admin(membership)
    return card, column, membership
