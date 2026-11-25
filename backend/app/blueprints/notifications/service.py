"""Notification logic (R10). Other services call notify(); routes never create notifications (BE-11)."""
from sqlalchemy import case, func

from app.errors import ForbiddenError, NotFoundError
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


def list_notifications(user_id, page, per_page):
    """One page of the user's notifications, newest first (R10.2).

    `total` and `unread_count` cover all of the user's notifications, not just this
    page, so the bell badge is right even past page 1 (BE-11). Both come from one
    aggregate query, because the frontend polls this route every 30 seconds.
    """
    mine = Notification.active().filter(Notification.user_id == user_id)

    total, unread_count = mine.with_entities(
        func.count(Notification.id),
        func.coalesce(func.sum(case((Notification.is_read.is_(False), 1), else_=0)), 0),
    ).one()

    items = (mine
             .order_by(Notification.created_at.desc(), Notification.id.desc())
             .offset((page - 1) * per_page)
             .limit(per_page)
             .all())
    return {"items": items, "page": page, "per_page": per_page,
            "total": total, "unread_count": unread_count}


def mark_read(notification_id, user_id):
    """Mark one notification as read. Calling it again is harmless (R10.4)."""
    notification = Notification.active().filter_by(id=notification_id).first()
    if notification is None:
        raise NotFoundError("Notification not found")
    if notification.user_id != user_id:
        raise ForbiddenError("This notification belongs to another user")
    notification.is_read = True
    db.session.commit()
    return notification
