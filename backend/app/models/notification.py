from app.extensions import db
from app.models.base import BaseModel

CARD_ASSIGNED = "card_assigned"
CARD_COMMENTED = "card_commented"
BOARD_MEMBER_ADDED = "board_member_added"


class Notification(BaseModel):
    __tablename__ = "notifications"

    user_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False, index=True)
    type = db.Column(db.String(30), nullable=False)
    message = db.Column(db.String(255), nullable=False)
    board_id = db.Column(db.String(36), db.ForeignKey("boards.id"), nullable=True, index=True)
    card_id = db.Column(db.String(36), db.ForeignKey("cards.id"), nullable=True, index=True)
    is_read = db.Column(db.Boolean, nullable=False, default=False, index=True)

    __table_args__ = (
        db.CheckConstraint(
            "type IN ('card_assigned', 'card_commented', 'board_member_added')",
            name="ck_notifications_type",
        ),
    )
