"""Auth routes: parse, call service, serialize, return (BE-02). Both routes are public (BE-08)."""
from flask import request

from app.blueprints.auth import auth_bp
from app.blueprints.auth import service as auth_service
from app.blueprints.auth.schema import LoginSchema, RegisterSchema
from app.blueprints.users.schema import UserSchema
from app.utils.responses import success


@auth_bp.post("/auth/register")
def register():
    data = RegisterSchema().load(request.get_json(silent=True) or {})
    user = auth_service.register_user(data)
    return success(UserSchema().dump(user), 201)


@auth_bp.post("/auth/login")
def login():
    data = LoginSchema().load(request.get_json(silent=True) or {})
    result = auth_service.login_user(data)
    return success({
        "token": result["token"],
        "expires_in": result["expires_in"],
        "user": UserSchema().dump(result["user"]),
    })
