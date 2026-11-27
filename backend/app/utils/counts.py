"""Bulk counts for list views, so serializers never count per row (DB-11, NFR-2)."""
from sqlalchemy import func

from app.extensions import db
from app.models import Comment


def attach_comment_counts(cards):
    """Set card.comment_count for every card with one grouped query."""
    cards = list(cards)
    if not cards:
        return cards
    counts = dict(
        db.session.query(Comment.card_id, func.count(Comment.id))
        .filter(Comment.card_id.in_([c.id for c in cards]), Comment.deleted_at.is_(None))
        .group_by(Comment.card_id)
        .all()
    )
    for card in cards:
        card.__dict__["_comment_count"] = counts.get(card.id, 0)
    return cards
