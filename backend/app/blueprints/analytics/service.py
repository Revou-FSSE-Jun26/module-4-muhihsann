"""Board analytics (R11). Admin only (BE-09).

Every number is counted by the database with joins and GROUP BY (DB-11, R11.4).
Python only reshapes the result rows into JSON; it never counts.
Every query starts from Model.active() (DB-05). Joined tables that active() cannot
reach get their soft-delete condition written in the join or WHERE clause.
"""
from datetime import timedelta

from sqlalchemy import and_, func

from app.models import BoardColumn, BoardMember, Card, Comment, User, utcnow
from app.utils.permissions import require_admin


def week_start(now):
    """Monday 00:00 UTC of the ISO week that contains `now` (R11.2)."""
    monday = now - timedelta(days=now.weekday())
    return monday.replace(hour=0, minute=0, second=0, microsecond=0)


def _cards_per_column(board_id):
    """Active cards per active column, in column order. Empty columns report 0 (R11.1)."""
    rows = (BoardColumn.active()
            .filter(BoardColumn.board_id == board_id)
            .outerjoin(Card, and_(Card.column_id == BoardColumn.id, Card.deleted_at.is_(None)))
            .with_entities(BoardColumn.id, BoardColumn.name, func.count(Card.id))
            # BoardColumn.order is grouped too: PostgreSQL rejects ORDER BY on an ungrouped column.
            .group_by(BoardColumn.id, BoardColumn.name, BoardColumn.order)
            .order_by(BoardColumn.order)
            .all())
    return [{"column_id": cid, "column_name": name, "card_count": count} for cid, name, count in rows]


def _board_cards(board_id):
    """Active cards in active columns of this board, as a query to build on."""
    return (Card.active()
            .join(BoardColumn, BoardColumn.id == Card.column_id)
            .filter(BoardColumn.board_id == board_id, BoardColumn.deleted_at.is_(None)))


def _completed_since(board_id, since):
    """Cards on the board completed at or after `since` (R11.2)."""
    return (_board_cards(board_id)
            .filter(Card.completed_at >= since)
            .with_entities(func.count(Card.id))
            .scalar())


def _member_activity(board_id):
    """Per active member: cards created, cards assigned, comments written on this board (R11.3).

    One query: members joined to users, outer-joined to three grouped subqueries.
    The outer joins give 0 (not a missing row) for members with no activity.
    """
    created = (_board_cards(board_id)
               .with_entities(Card.created_by.label("user_id"), func.count(Card.id).label("n"))
               .group_by(Card.created_by)
               .subquery())
    assigned = (_board_cards(board_id)
                .filter(Card.assignee_id.isnot(None))
                .with_entities(Card.assignee_id.label("user_id"), func.count(Card.id).label("n"))
                .group_by(Card.assignee_id)
                .subquery())
    comments = (Comment.active()
                .join(Card, Card.id == Comment.card_id)
                .join(BoardColumn, BoardColumn.id == Card.column_id)
                .filter(BoardColumn.board_id == board_id,
                        BoardColumn.deleted_at.is_(None),
                        Card.deleted_at.is_(None))
                .with_entities(Comment.user_id.label("user_id"), func.count(Comment.id).label("n"))
                .group_by(Comment.user_id)
                .subquery())

    rows = (BoardMember.active()
            .filter(BoardMember.board_id == board_id)
            .join(User, User.id == BoardMember.user_id)
            .outerjoin(created, created.c.user_id == User.id)
            .outerjoin(assigned, assigned.c.user_id == User.id)
            .outerjoin(comments, comments.c.user_id == User.id)
            .with_entities(
                User.id,
                User.name,
                func.coalesce(created.c.n, 0),
                func.coalesce(assigned.c.n, 0),
                func.coalesce(comments.c.n, 0),
            )
            .order_by(User.name, User.id)
            .all())
    return [
        {"user_id": uid, "name": name, "cards_created": made, "cards_assigned": given, "comments": wrote}
        for uid, name, made, given, wrote in rows
    ]


def get_board_analytics(board_id, user_id, now=None):
    require_admin(board_id, user_id)
    start = week_start(now or utcnow())
    return {
        "cards_per_column": _cards_per_column(board_id),
        "completed_this_week": _completed_since(board_id, start),
        "week_start": start,
        "member_activity": _member_activity(board_id),
    }
