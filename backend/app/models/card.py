from app.extensions import db
from app.models.base import BaseModel

PRIORITIES = ("low", "medium", "high")


class Card(BaseModel):
    __tablename__ = "cards"

    column_id = db.Column(db.String(36), db.ForeignKey("columns.id"), nullable=False, index=True)
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=True)
    priority = db.Column(db.String(10), nullable=False, default="medium")
    assignee_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=True, index=True)
    created_by = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False, index=True)
    completed_at = db.Column(db.DateTime(timezone=True), nullable=True, index=True)
    order = db.Column(db.Float, nullable=False)  # DB-03: FLOAT order strategy

    column = db.relationship("BoardColumn", back_populates="cards")
    assignee = db.relationship("User", foreign_keys=[assignee_id])
    creator = db.relationship("User", foreign_keys=[created_by])
    comments = db.relationship("Comment", back_populates="card", order_by="Comment.created_at")

    __table_args__ = (
        db.CheckConstraint('"order" > 0', name="ck_cards_order_positive"),
        db.CheckConstraint("priority IN ('low', 'medium', 'high')", name="ck_cards_priority"),
        db.CheckConstraint("length(trim(title)) > 0", name="ck_cards_title_not_blank"),
    )
