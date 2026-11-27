"""Activity schemas (BE-06, BE-07). Pagination limits match notifications (R23.2)."""
from marshmallow import RAISE, Schema, fields, validate

from app.blueprints.cards.schema import UserRefSchema

MAX_PER_PAGE = 100


class ActivityQuerySchema(Schema):
    class Meta:
        unknown = RAISE

    page = fields.Integer(load_default=1, validate=validate.Range(min=1))
    per_page = fields.Integer(load_default=20, validate=validate.Range(min=1, max=MAX_PER_PAGE))


class BoardRefSchema(Schema):
    id = fields.String()
    name = fields.String()


class CardRefSchema(Schema):
    id = fields.String()
    code = fields.String()
    title = fields.String()


class ActivitySchema(Schema):
    id = fields.String(dump_only=True)
    type = fields.String(dump_only=True)
    detail = fields.String(dump_only=True)
    board = fields.Nested(BoardRefSchema, dump_only=True)
    card = fields.Nested(CardRefSchema, dump_only=True, allow_none=True)
    actor = fields.Nested(UserRefSchema, dump_only=True)
    created_at = fields.DateTime(dump_only=True)


class ActivityPageSchema(Schema):
    items = fields.List(fields.Nested(ActivitySchema), dump_only=True)
    page = fields.Integer(dump_only=True)
    per_page = fields.Integer(dump_only=True)
    total = fields.Integer(dump_only=True)
