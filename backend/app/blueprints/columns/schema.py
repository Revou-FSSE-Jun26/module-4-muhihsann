"""Column schemas. Output schemas first; input schemas are added with the columns routes (task 9)."""
from marshmallow import Schema, fields

from app.blueprints.cards.schema import CardSchema


class ColumnSchema(Schema):
    id = fields.String(dump_only=True)
    board_id = fields.String(dump_only=True)
    name = fields.String(dump_only=True)
    order = fields.Float(dump_only=True)
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)


class ColumnWithCardsSchema(ColumnSchema):
    cards = fields.List(fields.Nested(CardSchema), dump_only=True)
