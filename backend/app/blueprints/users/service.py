"""Current-user profile logic (R15)."""
from sqlalchemy import case, distinct, func
from sqlalchemy.exc import IntegrityError

from app.errors import BadRequestError, ConflictError, UnauthorizedError
from app.extensions import db
from app.models import Board, BoardColumn, BoardMember, Card, TimeEntry, User, utcnow
from app.utils.dates import week_start


def get_current_user(user_id):
    user = User.active().filter_by(id=user_id).first()
    if user is None:
        # The token is valid but the account is gone, so treat it as signed out.
        raise UnauthorizedError("Account not found")
    return user


def update_current_user(user_id, data):
    user = get_current_user(user_id)

    new_email = data.get("email")
    if new_email and new_email != user.email:
        # Checks all rows, including soft-deleted ones, because the unique index covers them (DB-05).
        taken = User.query.filter(User.email == new_email, User.id != user.id).first()
        if taken is not None:
            raise ConflictError("Email already registered")
        user.email = new_email

    if "name" in data:
        user.name = data["name"]

    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        raise ConflictError("Email already registered")
    return user


def change_password(user_id, data):
    """Change a known password (R29.1, R29.2). Wrong current password is a 400, not a 401:
    the user is signed in, the field value is wrong."""
    user = get_current_user(user_id)
    if not user.check_password(data["current_password"]):
        raise BadRequestError("Current password is incorrect",
                              {"current_password": ["Current password is incorrect."]})
    if data["new_password"] == data["current_password"]:
        raise BadRequestError("New password must be different",
                              {"new_password": ["Choose a password you are not using now."]})
    user.set_password(data["new_password"])
    db.session.commit()
    return {"changed": True}


def get_stats(user_id, now=None):
    """Dashboard numbers in three aggregate queries, whatever the data size (R22.1, R22.2)."""
    my_boards = (db.session.query(BoardMember.board_id)
                 .join(Board, Board.id == BoardMember.board_id)
                 .filter(BoardMember.user_id == user_id,
                         BoardMember.deleted_at.is_(None),
                         Board.deleted_at.is_(None)))

    active_projects, active_users = (
        db.session.query(func.count(distinct(BoardMember.board_id)), func.count(distinct(BoardMember.user_id)))
        .filter(BoardMember.board_id.in_(my_boards), BoardMember.deleted_at.is_(None))
        .one()
    )
    total_tasks, pending_tasks = (
        db.session.query(func.count(Card.id),
                         func.coalesce(func.sum(case((Card.completed_at.is_(None), 1), else_=0)), 0))
        .join(BoardColumn, BoardColumn.id == Card.column_id)
        .filter(BoardColumn.board_id.in_(my_boards),
                BoardColumn.deleted_at.is_(None),
                Card.deleted_at.is_(None))
        .one()
    )
    minutes = (
        db.session.query(func.coalesce(func.sum(TimeEntry.minutes), 0))
        .filter(TimeEntry.user_id == user_id,
                TimeEntry.deleted_at.is_(None),
                TimeEntry.logged_at >= week_start(now or utcnow()))
        .scalar()
    )
    return {
        "active_users": active_users,
        "active_projects": active_projects,
        "total_tasks": total_tasks,
        "pending_tasks": pending_tasks,
        "time_tracked_week_minutes": minutes,
    }
