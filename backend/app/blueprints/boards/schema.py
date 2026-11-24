"""Board and membership schemas (BE-06, BE-07)."""
from marshmallow import RAISE, Schema, fields, pre_load, validate

from app.blueprints.columns.schema import ColumnWithCardsSchema
from app.models import ROLES


def _strip(data, *keys):
    if isinstance(data, dict):
        data = dict(data)
        for key in keys:
            if isinstance(data.get(key), str):
                data[key] = data[key].strip()
    return data


# --- input ---------------------------------------------------------------------

class BoardNameSchema(Schema):
    """Used for both create and rename: the only writable field is the name."""

    class Meta:
        unknown = RAISE

    name = fields.String(required=True, validate=validate.Length(min=1, max=100))

    @pre_load
    def strip(self, data, **kwargs):
        return _strip(data, "name")


class MemberAddSchema(Schema):
    class Meta:
        unknown = RAISE

    email = fields.Email(required=True)
    role = fields.String(load_default="member", validate=validate.OneOf(ROLES))

    @pre_load
    def normalize(self, data, **kwargs):
        data = _strip(data, "email")
        if isinstance(data, dict) and isinstance(data.get("email"), str):
            data["email"] = data["email"].lower()
        return data


class MemberRoleSchema(Schema):
    class Meta:
        unknown = RAISE

    role = fields.String(required=True, validate=validate.OneOf(ROLES))


# --- output --------------------------------------------------------------------

class BoardSchema(Schema):
    id = fields.String(dump_only=True)
    name = fields.String(dump_only=True)
    owner_id = fields.String(dump_only=True)
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)


class BoardDetailSchema(BoardSchema):
    columns = fields.List(fields.Nested(ColumnWithCardsSchema), dump_only=True)


class MemberSchema(Schema):
    user_id = fields.String(dump_only=True)
    name = fields.String(dump_only=True, attribute="user.name")
    email = fields.String(dump_only=True, attribute="user.email")
    role = fields.String(dump_only=True)
