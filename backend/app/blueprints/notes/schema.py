"""Note schemas (BE-06, BE-07)."""
from marshmallow import RAISE, Schema, ValidationError, fields, pre_load, validate, validates_schema

from app.blueprints.cards.schema import UserRefSchema

TITLE = validate.Length(min=1, max=200)
CONTENT = validate.Length(max=20000)


def _strip_title(data):
    if isinstance(data, dict) and isinstance(data.get("title"), str):
        data = {**data, "title": data["title"].strip()}
    return data


class NoteCreateSchema(Schema):
    class Meta:
        unknown = RAISE

    title = fields.String(required=True, validate=TITLE)
    content = fields.String(load_default="", validate=CONTENT)

    @pre_load
    def clean(self, data, **kwargs):
        return _strip_title(data)


class NoteUpdateSchema(Schema):
    class Meta:
        unknown = RAISE

    title = fields.String(validate=TITLE)
    content = fields.String(validate=CONTENT)

    @pre_load
    def clean(self, data, **kwargs):
        return _strip_title(data)

    @validates_schema
    def require_one_field(self, data, **kwargs):
        if not data:
            raise ValidationError("Provide title or content to update.")


class NoteSchema(Schema):
    id = fields.String(dump_only=True)
    board_id = fields.String(dump_only=True)
    title = fields.String(dump_only=True)
    content = fields.String(dump_only=True)
    author = fields.Nested(UserRefSchema, dump_only=True)
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)
