from app.extensions import db
from app.models.base import BaseModel, utcnow


class TimeEntry(BaseModel):
    """Minutes a member logged on a card (R21)."""

    __tablename__ = "time_entries"

    card_id = db.Column(db.String(36), db.ForeignKey("cards.id"), nullable=False, index=True)
    user_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False)
    minutes = db.Column(db.Integer, nullable=False)
    note = db.Column(db.String(200), nullable=True)
    logged_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    author = db.relationship("User")

    __table_args__ = (
        db.CheckConstraint("minutes BETWEEN 1 AND 1440", name="ck_time_entries_minutes"),
        # "my time this week" filters on both columns (DB-07)
        db.Index("ix_time_entries_user_logged", "user_id", "logged_at"),
    )
