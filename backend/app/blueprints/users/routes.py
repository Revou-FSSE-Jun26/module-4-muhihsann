"""Current-user routes (BE-02, BE-08)."""
from flask import request
from flask_jwt_extended import jwt_required

from app.blueprints.users import service as user_service
from app.blueprints.users import users_bp
from app.blueprints.users.schema import PasswordChangeSchema, StatsSchema, UserSchema, UserUpdateSchema
from app.utils.auth import current_user_id
from app.utils.responses import success


@users_bp.get("/users/me")
@jwt_required()
def get_me():
    user = user_service.get_current_user(current_user_id())
    return success(UserSchema().dump(user))


@users_bp.patch("/users/me")
@jwt_required()
def update_me():
    data = UserUpdateSchema().load(request.get_json(silent=True) or {})
    user = user_service.update_current_user(current_user_id(), data)
    return success(UserSchema().dump(user))


@users_bp.get("/users/me/stats")
@jwt_required()
def my_stats():
    return success(StatsSchema().dump(user_service.get_stats(current_user_id())))


@users_bp.patch("/users/me/password")
@jwt_required()
def change_password():
    data = PasswordChangeSchema().load(request.get_json(silent=True) or {})
    return success(user_service.change_password(current_user_id(), data))
