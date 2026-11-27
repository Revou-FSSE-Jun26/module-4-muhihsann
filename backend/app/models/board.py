import re

from app.extensions import db
from app.models.base import BaseModel

ROLE_ADMIN = "admin"
ROLE_MEMBER = "member"
ROLES = (ROLE_ADMIN, ROLE_MEMBER)


def board_key(name):
    """First three letters of the first word, in capitals, padded with X (R20.1).

    "Website Redesign" -> "WEB", "Q4 Marketing" -> "QXX", "UX" -> "UXX".
    Falls back to the letters of the whole name, then to "BRD".
    """
    words = (name or "").split()
    letters = re.sub(r"[^A-Za-z]", "", words[0] if words else "").upper()
    if not letters:
        letters = re.sub(r"[^A-Za-z]", "", name or "").upper()
    return letters[:3].ljust(3, "X") if letters else "BRD"


def _default_key(context):
    return board_key(context.get_current_parameters().get("name"))


class Board(BaseModel):
    __tablename__ = "boards"

    name = db.Column(db.String(100), nullable=False)
    key = db.Column(db.String(5), nullable=False, default=_default_key)
    card_seq = db.Column(db.Integer, nullable=False, default=0)  # last card number used (DB-14)
    owner_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False, index=True)
    company_id = db.Column(db.String(36), db.ForeignKey("companies.id"), nullable=True, index=True)

    columns = db.relationship("BoardColumn", back_populates="board", order_by="BoardColumn.order")
    members = db.relationship("BoardMember", back_populates="board")

    __table_args__ = (
        db.CheckConstraint("length(trim(name)) > 0", name="ck_boards_name_not_blank"),
        db.CheckConstraint("length(key) BETWEEN 2 AND 5", name="ck_boards_key_length"),
    )


class BoardMember(BaseModel):
    __tablename__ = "board_members"

    board_id = db.Column(db.String(36), db.ForeignKey("boards.id"), nullable=False, index=True)
    user_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False, index=True)
    role = db.Column(db.String(10), nullable=False, default=ROLE_MEMBER)

    board = db.relationship("Board", back_populates="members")
    user = db.relationship("User")

    __table_args__ = (
        db.UniqueConstraint("board_id", "user_id", name="uq_board_members_board_user"),
        db.CheckConstraint("role IN ('admin', 'member')", name="ck_board_members_role"),
    )
