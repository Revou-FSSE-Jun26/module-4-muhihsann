"""User schemas. Output and input are separate classes (BE-07)."""
from marshmallow import RAISE, Schema, ValidationError, fields, pre_load, validate, validates_schema


class UserSchema(Schema):
    """Public user representation. There is deliberately no password field (R15.1)."""

    id = fields.String(dump_only=True)
    name = fields.String(dump_only=True)
    email = fields.String(dump_only=True)
    created_at = fields.DateTime(dump_only=True)


class UserUpdateSchema(Schema):
    class Meta:
        unknown = RAISE  # "password" or any other key -> 400 (R15.3, BE-10)

    name = fields.String(validate=validate.Length(min=1, max=100))
    email = fields.Email(validate=validate.Length(max=255))

    @pre_load
    def normalize(self, data, **kwargs):
        if isinstance(data, dict):
            data = dict(data)
            if isinstance(data.get("name"), str):
                data["name"] = data["name"].strip()
            if isinstance(data.get("email"), str):
                data["email"] = data["email"].strip().lower()
        return data

    @validates_schema
    def require_one_field(self, data, **kwargs):
        if not data:
            raise ValidationError("Provide name or email to update.")


class PasswordChangeSchema(Schema):
    """PATCH /api/users/me/password (R29). The only way to change a password (BE-10)."""

    class Meta:
        unknown = RAISE

    current_password = fields.String(required=True, load_only=True, validate=validate.Length(min=1))
    new_password = fields.String(required=True, load_only=True, validate=validate.Length(min=8, max=128))


class StatsSchema(Schema):
    active_users = fields.Integer(dump_only=True)
    active_projects = fields.Integer(dump_only=True)
    total_tasks = fields.Integer(dump_only=True)
    pending_tasks = fields.Integer(dump_only=True)
    time_tracked_week_minutes = fields.Integer(dump_only=True)
