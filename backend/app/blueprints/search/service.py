"""Search boards and cards the user can see (R30)."""
import re

from sqlalchemy import and_, func, or_
from sqlalchemy.orm import contains_eager

from app.extensions import db
from app.models import Board, BoardColumn, BoardMember, Card

MAX_RESULTS = 20
CODE = re.compile(r"^([A-Za-z]{2,5})-(\d+)$")


def _like(q):
    """Case-insensitive 'contains' pattern with LIKE wildcards in the input escaped."""
    escaped = q.lower().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"


def _my_board_ids(user_id):
    return (db.session.query(BoardMember.board_id)
            .filter(BoardMember.user_id == user_id, BoardMember.deleted_at.is_(None)))


def search(user_id, q):
    """Up to 20 results in total: matching boards first, then matching cards (R30.1).

    A card matches on its title, or exactly on its code when q looks like one (WEB-145).
    Every query is limited to the user's active memberships and starts from active().
    """
    pattern = _like(q)
    boards = (Board.active()
              .filter(Board.id.in_(_my_board_ids(user_id)),
                      func.lower(Board.name).like(pattern, escape="\\"))
              .order_by(Board.name)
              .limit(MAX_RESULTS)
              .all())

    card_match = func.lower(Card.title).like(pattern, escape="\\")
    code = CODE.match(q)
    if code:
        card_match = or_(card_match, and_(Board.key == code.group(1).upper(), Card.number == int(code.group(2))))

    remaining = MAX_RESULTS - len(boards)
    cards = []
    if remaining > 0:
        cards = (Card.active()
                 .join(BoardColumn, BoardColumn.id == Card.column_id)
                 .join(Board, Board.id == BoardColumn.board_id)
                 .filter(Board.id.in_(_my_board_ids(user_id)),
                         Board.deleted_at.is_(None),
                         BoardColumn.deleted_at.is_(None),
                         card_match)
                 .options(contains_eager(Card.column).contains_eager(BoardColumn.board))
                 .order_by(Board.name, Card.number)
                 .limit(remaining)
                 .all())
    return {
        "boards": boards,
        "cards": [{"id": c.id, "code": c.code, "title": c.title, "board_id": c.column.board.id,
                   "board_name": c.column.board.name, "column_name": c.column.name} for c in cards],
    }
