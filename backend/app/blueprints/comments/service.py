"""Comment logic (R9). Board members may read and add; only the author may edit or delete (BE-09)."""
from sqlalchemy.orm import selectinload

from app.blueprints.activity.service import record_activity
from app.blueprints.notifications.service import notify
from app.errors import ForbiddenError, NotFoundError
from app.extensions import db
from app.models import CARD_COMMENTED, COMMENT_ADDED, Comment, User
from app.utils.permissions import require_card_member


def list_comments(card_id, user_id):
    """Active comments on the card, oldest first, with their authors (R9.4)."""
    card, _, _ = require_card_member(card_id, user_id)
    return (Comment.active()
            .filter_by(card_id=card.id)
            .options(selectinload(Comment.author))
            .order_by(Comment.created_at, Comment.id)
            .all())


def add_comment(card_id, user_id, content):
    """Create the comment and notify the card's creator and assignee (R9.1, R10.1).

    The author is never notified about their own comment, and a person who is
    both creator and assignee gets one notification, not two.
    """
    card, column, _ = require_card_member(card_id, user_id)
    comment = Comment(card_id=card.id, user_id=user_id, content=content)
    db.session.add(comment)
    db.session.flush()

    author = db.session.get(User, user_id)
    for recipient in {card.created_by, card.assignee_id} - {None}:
        notify(recipient, CARD_COMMENTED, f"{author.name} commented on {card.title}",
               board_id=column.board_id, card_id=card.id, actor_id=user_id)
    record_activity(column.board_id, user_id, COMMENT_ADDED, card, f"on {card.code}")
    db.session.commit()
    return comment


def _own_comment(comment_id, user_id):
    """Load an active comment the user wrote, on a card they can still access.

    404 if the comment, card, column, or board is gone. 403 if the user is no longer
    a board member, or is not the author (R9.7).
    """
    comment = Comment.active().filter_by(id=comment_id).first()
    if comment is None:
        raise NotFoundError("Comment not found")
    require_card_member(comment.card_id, user_id)
    if comment.user_id != user_id:
        raise ForbiddenError("Only the comment author can do this")
    return comment


def edit_comment(comment_id, user_id, content):
    comment = _own_comment(comment_id, user_id)
    comment.content = content
    db.session.commit()
    return comment


def delete_comment(comment_id, user_id):
    comment = _own_comment(comment_id, user_id)
    comment.soft_delete()
    db.session.commit()
    return comment.id
