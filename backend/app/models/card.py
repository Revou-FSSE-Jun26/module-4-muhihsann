from sqlalchemy import text

from app.extensions import db
from app.models.base import BaseModel

PRIORITIES = ("low", "medium", "high", "urgent")


def _next_card_number(context):
    """Insert default for Card.number: take the board's next value atomically (DB-14).

    Runs inside the INSERT's transaction, so every card gets a number whether it is
    created by the API or directly, and two cards created at once never share one.
    The UPDATE locks the board row in PostgreSQL until the transaction ends.
    """
    column_id = context.get_current_parameters()["column_id"]
    conn = context.connection
    conn.execute(
        text("UPDATE boards SET card_seq = card_seq + 1 "
             "WHERE id = (SELECT board_id FROM columns WHERE id = :column_id)"),
        {"column_id": column_id},
    )
    return conn.execute(
        text("SELECT boards.card_seq FROM boards JOIN columns ON columns.board_id = boards.id "
             "WHERE columns.id = :column_id"),
        {"column_id": column_id},
    ).scalar_one()


class Card(BaseModel):
    __tablename__ = "cards"

    column_id = db.Column(db.String(36), db.ForeignKey("columns.id"), nullable=False, index=True)
    number = db.Column(db.Integer, nullable=False, default=_next_card_number)  # per board, DB-14
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=True)
    priority = db.Column(db.String(10), nullable=False, default="medium")
    due_date = db.Column(db.Date, nullable=True, index=True)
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
        db.CheckConstraint("priority IN ('low', 'medium', 'high', 'urgent')", name="ck_cards_priority"),
        db.CheckConstraint("length(trim(title)) > 0", name="ck_cards_title_not_blank"),
    )

    @property
    def code(self):
        """Short reference such as WEB-145 (R20.2).

        column and board are many-to-one lookups by primary key, so after the board
        view has loaded them they come from the identity map without a query.
        """
        return f"{self.column.board.key}-{self.number}"

    @property
    def comment_count(self):
        """Set in bulk by app.utils.counts.attach_comment_counts (one grouped query).

        The fallback query is only for single-card responses; list views must attach
        counts first so they never count per card (DB-11).
        """
        cached = self.__dict__.get("_comment_count")
        if cached is not None:
            return cached
        from app.models.comment import Comment
        return Comment.active().filter_by(card_id=self.id).count()
