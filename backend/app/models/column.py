from app.extensions import db
from app.models.base import BaseModel

# Column header colours, assigned in this order as columns are added (R20.7).
COLORS = ("gray", "pink", "green", "peach", "blue", "violet")


class BoardColumn(BaseModel):
    """A Kanban column. Named BoardColumn so it never shadows db.Column (CHANGELOG C-07)."""

    __tablename__ = "columns"

    board_id = db.Column(db.String(36), db.ForeignKey("boards.id"), nullable=False, index=True)
    name = db.Column(db.String(100), nullable=False)
    order = db.Column(db.Float, nullable=False)  # DB-03
    color = db.Column(db.String(10), nullable=False, default="gray")

    board = db.relationship("Board", back_populates="columns")
    cards = db.relationship("Card", back_populates="column", order_by="Card.order")

    __table_args__ = (
        db.CheckConstraint('"order" > 0', name="ck_columns_order_positive"),
        db.CheckConstraint("length(trim(name)) > 0", name="ck_columns_name_not_blank"),
        db.CheckConstraint("color IN ('gray', 'pink', 'green', 'peach', 'blue', 'violet')", name="ck_columns_color"),
    )
