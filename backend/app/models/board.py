from app.extensions import db
from app.models.base import BaseModel

ROLE_ADMIN = "admin"
ROLE_MEMBER = "member"
ROLES = (ROLE_ADMIN, ROLE_MEMBER)


class Board(BaseModel):
    __tablename__ = "boards"

    name = db.Column(db.String(100), nullable=False)
    owner_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False, index=True)

    columns = db.relationship("BoardColumn", back_populates="board", order_by="BoardColumn.order")
    members = db.relationship("BoardMember", back_populates="board")

    __table_args__ = (
        db.CheckConstraint("length(trim(name)) > 0", name="ck_boards_name_not_blank"),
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
