"""Comment schemas (BE-06, BE-07)."""
from marshmallow import RAISE, Schema, fields, pre_load, validate

from app.blueprints.cards.schema import UserRefSchema


# --- input ---------------------------------------------------------------------

class CommentContentSchema(Schema):
    """Used for both create and edit: the only writable field is the content (R9.1, R9.2, R9.5)."""

    class Meta:
        unknown = RAISE

    content = fields.String(required=True, validate=validate.Length(min=1, max=2000))

    @pre_load
    def strip(self, data, **kwargs):
        # A content of only spaces becomes "" and fails the min length, so blank -> 400 (R9.2).
        if isinstance(data, dict) and isinstance(data.get("content"), str):
            data = {**data, "content": data["content"].strip()}
        return data


# --- output --------------------------------------------------------------------

class CommentSchema(Schema):
    id = fields.String(dump_only=True)
    card_id = fields.String(dump_only=True)
    content = fields.String(dump_only=True)
    author = fields.Nested(UserRefSchema, dump_only=True)
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)
