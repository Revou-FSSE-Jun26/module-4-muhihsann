"""Comment routes (BE-02, BE-08)."""
from flask import request
from flask_jwt_extended import jwt_required

from app.blueprints.comments import comments_bp
from app.blueprints.comments import service as comment_service
from app.blueprints.comments.schema import CommentContentSchema, CommentSchema
from app.utils.auth import current_user_id
from app.utils.responses import deleted, success


def _body():
    return request.get_json(silent=True) or {}


@comments_bp.get("/cards/<card_id>/comments")
@jwt_required()
def list_comments(card_id):
    comments = comment_service.list_comments(card_id, current_user_id())
    return success(CommentSchema(many=True).dump(comments))


@comments_bp.post("/cards/<card_id>/comments")
@jwt_required()
def add_comment(card_id):
    data = CommentContentSchema().load(_body())
    comment = comment_service.add_comment(card_id, current_user_id(), data["content"])
    return success(CommentSchema().dump(comment), 201)


@comments_bp.patch("/comments/<comment_id>")
@jwt_required()
def edit_comment(comment_id):
    data = CommentContentSchema().load(_body())
    comment = comment_service.edit_comment(comment_id, current_user_id(), data["content"])
    return success(CommentSchema().dump(comment))


@comments_bp.delete("/comments/<comment_id>")
@jwt_required()
def delete_comment(comment_id):
    return deleted(comment_service.delete_comment(comment_id, current_user_id()))
