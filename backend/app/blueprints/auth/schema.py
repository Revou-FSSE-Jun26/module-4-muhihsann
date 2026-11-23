"""Input schemas for auth. Output uses UserSchema from the users blueprint (BE-07)."""
from marshmallow import RAISE, Schema, fields, pre_load, validate


def _normalize(data):
    """Trim name and email, and lower-case email, so 'A@x.com ' and 'a@x.com' are one account."""
    if isinstance(data, dict):
        data = dict(data)
        if isinstance(data.get("name"), str):
            data["name"] = data["name"].strip()
        if isinstance(data.get("email"), str):
            data["email"] = data["email"].strip().lower()
    return data


class RegisterSchema(Schema):
    class Meta:
        unknown = RAISE

    name = fields.String(required=True, validate=validate.Length(min=1, max=100))
    email = fields.Email(required=True, validate=validate.Length(max=255))
    password = fields.String(required=True, load_only=True, validate=validate.Length(min=8, max=128))

    @pre_load
    def normalize(self, data, **kwargs):
        return _normalize(data)


class LoginSchema(Schema):
    class Meta:
        unknown = RAISE

    email = fields.Email(required=True)
    password = fields.String(required=True, load_only=True, validate=validate.Length(min=1))

    @pre_load
    def normalize(self, data, **kwargs):
        return _normalize(data)
