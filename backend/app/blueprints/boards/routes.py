"""Board and member routes (BE-02, BE-08)."""
from flask import request
from flask_jwt_extended import jwt_required

from app.blueprints.boards import boards_bp
from app.blueprints.boards import service as board_service
from app.blueprints.boards.schema import (
    BoardDetailSchema,
    BoardNameSchema,
    BoardSchema,
    BoardUpdateSchema,
    MemberAddSchema,
    MemberRoleSchema,
    MemberSchema,
)
from app.utils.auth import current_user_id
from app.utils.responses import deleted, success


def _body():
    return request.get_json(silent=True) or {}


def _board_out(board, role, member_count=None):
    out = BoardSchema().dump(board)
    out["my_role"] = role
    if member_count is not None:
        out["member_count"] = member_count
    return out


@boards_bp.post("/boards")
@jwt_required()
def create_board():
    data = BoardNameSchema().load(_body())
    board, role, member_count = board_service.create_board(current_user_id(), data["name"])
    return success(_board_out(board, role, member_count), 201)


@boards_bp.get("/boards")
@jwt_required()
def list_boards():
    rows = board_service.list_boards(current_user_id())
    return success([_board_out(board, role, count) for board, role, count in rows])


@boards_bp.get("/boards/<board_id>")
@jwt_required()
def get_board(board_id):
    board, role = board_service.get_board_detail(board_id, current_user_id())
    out = BoardDetailSchema().dump(board)
    out["my_role"] = role
    return success(out)


@boards_bp.patch("/boards/<board_id>")
@jwt_required()
def update_board(board_id):
    data = BoardUpdateSchema().load(_body())
    board, role = board_service.update_board(board_id, current_user_id(), data)
    return success(_board_out(board, role))


@boards_bp.delete("/boards/<board_id>")
@jwt_required()
def delete_board(board_id):
    return deleted(board_service.delete_board(board_id, current_user_id()))


@boards_bp.get("/boards/<board_id>/members")
@jwt_required()
def list_members(board_id):
    members = board_service.list_members(board_id, current_user_id())
    return success(MemberSchema(many=True).dump(members))


@boards_bp.post("/boards/<board_id>/members")
@jwt_required()
def add_member(board_id):
    data = MemberAddSchema().load(_body())
    member = board_service.add_member(board_id, current_user_id(), data["email"], data["role"])
    return success(MemberSchema().dump(member), 201)


@boards_bp.patch("/boards/<board_id>/members/<user_id>")
@jwt_required()
def change_member_role(board_id, user_id):
    data = MemberRoleSchema().load(_body())
    member = board_service.change_member_role(board_id, current_user_id(), user_id, data["role"])
    return success(MemberSchema().dump(member))


@boards_bp.delete("/boards/<board_id>/members/<user_id>")
@jwt_required()
def remove_member(board_id, user_id):
    return deleted(board_service.remove_member(board_id, current_user_id(), user_id))
