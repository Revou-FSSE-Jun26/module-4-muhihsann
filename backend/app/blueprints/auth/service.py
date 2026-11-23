"""Registration and login logic (R1, R2)."""
from flask import current_app
from flask_jwt_extended import create_access_token
from sqlalchemy.exc import IntegrityError
from werkzeug.security import check_password_hash, generate_password_hash

from app.errors import ConflictError, UnauthorizedError
from app.extensions import db
from app.models import User

INVALID_CREDENTIALS = "Invalid email or password"

# Compared against when the email is unknown, so both failure paths take the same time
# and an attacker cannot tell which emails are registered (BE-10).
_DUMMY_HASH = generate_password_hash("not-a-real-password")


def register_user(data):
    # Checks all rows, including soft-deleted ones, because the unique index covers them too.
    if User.query.filter_by(email=data["email"]).first() is not None:
        raise ConflictError("Email already registered")

    user = User(name=data["name"], email=data["email"])
    user.set_password(data["password"])
    db.session.add(user)
    try:
        db.session.commit()
    except IntegrityError:
        # Two registrations with the same email at the same moment.
        db.session.rollback()
        raise ConflictError("Email already registered")
    return user


def login_user(data):
    user = User.active().filter_by(email=data["email"]).first()
    if user is None:
        check_password_hash(_DUMMY_HASH, data["password"])
        raise UnauthorizedError(INVALID_CREDENTIALS)
    if not user.check_password(data["password"]):
        raise UnauthorizedError(INVALID_CREDENTIALS)

    expires = current_app.config["JWT_ACCESS_TOKEN_EXPIRES"]
    token = create_access_token(identity=user.id, expires_delta=expires)
    return {"token": token, "expires_in": int(expires.total_seconds()), "user": user}
