from app.extensions import db
from app.models.base import BaseModel

CARD_CREATED = "card_created"
CARD_MOVED = "card_moved"
CARD_COMPLETED = "card_completed"
COMMENT_ADDED = "comment_added"
MEMBER_ADDED = "member_added"
ACTIVITY_TYPES = (CARD_CREATED, CARD_MOVED, CARD_COMPLETED, COMMENT_ADDED, MEMBER_ADDED)


class Activity(BaseModel):
    """One event on a board, for the activity feed (R23)."""

    __tablename__ = "activities"

    board_id = db.Column(db.String(36), db.ForeignKey("boards.id"), nullable=False)
    actor_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False, index=True)
    card_id = db.Column(db.String(36), db.ForeignKey("cards.id"), nullable=True, index=True)
    type = db.Column(db.String(30), nullable=False)
    detail = db.Column(db.String(255), nullable=False, default="")

    board = db.relationship("Board")
    actor = db.relationship("User")
    card = db.relationship("Card")

    __table_args__ = (
        db.CheckConstraint(
            "type IN ('card_created', 'card_moved', 'card_completed', 'comment_added', 'member_added')",
            name="ck_activities_type",
        ),
        # the feed filters by board and sorts by time (DB-07)
        db.Index("ix_activities_board_created", "board_id", "created_at"),
    )
