"""Activity feed (R23). Other services call record_activity(); routes never write activities."""
from sqlalchemy.orm import selectinload

from app.extensions import db
from app.models import Activity, Board, BoardMember, Card

MAX_DETAIL = 255


def record_activity(board_id, actor_id, type_, card=None, detail=""):
    """Queue an activity in the current transaction. The caller commits (like notify())."""
    activity = Activity(
        board_id=board_id,
        actor_id=actor_id,
        card_id=card.id if card is not None else None,
        type=type_,
        detail=(detail or "")[:MAX_DETAIL],
    )
    db.session.add(activity)
    return activity


def _my_board_ids(user_id):
    return (db.session.query(BoardMember.board_id)
            .join(Board, Board.id == BoardMember.board_id)
            .filter(BoardMember.user_id == user_id,
                    BoardMember.deleted_at.is_(None),
                    Board.deleted_at.is_(None)))


def list_activity(user_id, page, per_page):
    """One page of activity on the user's boards, newest first (R23.2).

    A fixed number of queries per page: count, page, then one each for actors, boards,
    cards, and the cards' columns. card.code then reads the board from the identity map.
    """
    mine = Activity.active().filter(Activity.board_id.in_(_my_board_ids(user_id)))
    total = mine.count()
    items = (mine
             .options(selectinload(Activity.actor), selectinload(Activity.board),
                      selectinload(Activity.card).selectinload(Card.column))
             .order_by(Activity.created_at.desc(), Activity.id.desc())
             .offset((page - 1) * per_page)
             .limit(per_page)
             .all())
    return {"items": items, "page": page, "per_page": per_page, "total": total}
