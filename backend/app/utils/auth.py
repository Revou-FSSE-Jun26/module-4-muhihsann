"""Helpers for reading the authenticated user in routes."""
from flask_jwt_extended import get_jwt_identity


def current_user_id():
    """The JWT identity is the user id string (BE-08)."""
    return get_jwt_identity()
