"""Card schemas. Output schema first; input schemas are added with the cards routes (task 10)."""
from marshmallow import Schema, fields


class UserRefSchema(Schema):
    id = fields.String()
    name = fields.String()


class CardSchema(Schema):
    id = fields.String(dump_only=True)
    column_id = fields.String(dump_only=True)
    title = fields.String(dump_only=True)
    description = fields.String(dump_only=True, allow_none=True)
    priority = fields.String(dump_only=True)
    assignee = fields.Nested(UserRefSchema, dump_only=True, allow_none=True)
    created_by = fields.String(dump_only=True)
    completed_at = fields.DateTime(dump_only=True, allow_none=True)
    order = fields.Float(dump_only=True)
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)
