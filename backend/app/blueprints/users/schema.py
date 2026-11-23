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
