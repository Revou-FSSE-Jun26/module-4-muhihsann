"""Board and membership schemas (BE-06, BE-07)."""
from marshmallow import RAISE, Schema, ValidationError, fields, pre_load, validate, validates_schema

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


class BoardUpdateSchema(Schema):
    """PATCH /api/boards/<id>: name and/or key (R4.3, R20.1)."""

    class Meta:
        unknown = RAISE

    name = fields.String(validate=validate.Length(min=1, max=100))
    key = fields.String(validate=validate.Regexp(r"^[A-Z]{2,5}$", error="Use 2 to 5 letters, A to Z."))
    company_id = fields.UUID(allow_none=True)  # null unlinks (R27.4)

    @pre_load
    def normalize(self, data, **kwargs):
        data = _strip(data, "name", "key")
        if isinstance(data, dict) and isinstance(data.get("key"), str):
            data["key"] = data["key"].upper()
        return data

    @validates_schema
    def require_one_field(self, data, **kwargs):
        if not data:
            raise ValidationError("Provide name, key, or company_id to update.")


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
    key = fields.String(dump_only=True)
    company_id = fields.String(dump_only=True, allow_none=True)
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
