from app.extensions import db
from app.models.base import BaseModel


class Comment(BaseModel):
    __tablename__ = "comments"

    card_id = db.Column(db.String(36), db.ForeignKey("cards.id"), nullable=False, index=True)
    user_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False, index=True)
    content = db.Column(db.Text, nullable=False)

    card = db.relationship("Card", back_populates="comments")
    author = db.relationship("User")

    __table_args__ = (
        db.CheckConstraint("length(trim(content)) > 0", name="ck_comments_content_not_blank"),
    )
