"""Notification logic. Other services call notify(); routes never create notifications (BE-11)."""
from app.extensions import db
from app.models import Notification

MAX_MESSAGE = 255


def notify(user_id, type_, message, board_id=None, card_id=None, actor_id=None):
    """Queue a notification in the current transaction. The caller commits.

    Returns None without creating anything when the user caused the event themselves.
    """
    if user_id is None or user_id == actor_id:
        return None
    notification = Notification(
        user_id=user_id,
        type=type_,
        message=message[:MAX_MESSAGE],
        board_id=board_id,
        card_id=card_id,
    )
    db.session.add(notification)
    return notification
