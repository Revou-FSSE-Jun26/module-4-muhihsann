from app.extensions import db
from app.models.base import BaseModel


class Note(BaseModel):
    """Free-form notes on a board (R26)."""

    __tablename__ = "notes"

    board_id = db.Column(db.String(36), db.ForeignKey("boards.id"), nullable=False, index=True)
    user_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False, index=True)
    title = db.Column(db.String(200), nullable=False)
    content = db.Column(db.Text, nullable=False, default="")

    author = db.relationship("User")

    __table_args__ = (
        db.CheckConstraint("length(trim(title)) > 0", name="ck_notes_title_not_blank"),
    )
