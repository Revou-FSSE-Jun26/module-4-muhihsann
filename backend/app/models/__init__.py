"""Import every model so SQLAlchemy and Alembic see the full schema."""
from app.models.base import BaseModel, utcnow  # noqa: F401
from app.models.user import User  # noqa: F401
from app.models.board import Board, BoardMember, ROLE_ADMIN, ROLE_MEMBER, ROLES, board_key  # noqa: F401
from app.models.column import BoardColumn, COLORS  # noqa: F401
from app.models.card import Card, PRIORITIES  # noqa: F401
from app.models.comment import Comment  # noqa: F401
from app.models.notification import (  # noqa: F401
    Notification,
    CARD_ASSIGNED,
    CARD_COMMENTED,
    BOARD_MEMBER_ADDED,
)
