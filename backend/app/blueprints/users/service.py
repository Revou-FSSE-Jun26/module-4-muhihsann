"""Current-user profile logic (R15)."""
from sqlalchemy.exc import IntegrityError

from app.errors import ConflictError, UnauthorizedError
from app.extensions import db
from app.models import User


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
