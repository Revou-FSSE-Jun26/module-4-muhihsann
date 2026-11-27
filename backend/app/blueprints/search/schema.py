"""Search schemas (BE-06, BE-07)."""
from marshmallow import RAISE, Schema, fields, pre_load, validate


class SearchQuerySchema(Schema):
    class Meta:
        unknown = RAISE

    q = fields.String(required=True, validate=validate.Length(min=2, max=100))

    @pre_load
    def strip(self, data, **kwargs):
        if isinstance(data, dict) and isinstance(data.get("q"), str):
            data = {**data, "q": data["q"].strip()}
        return data


class BoardHitSchema(Schema):
    id = fields.String(dump_only=True)
    name = fields.String(dump_only=True)
    key = fields.String(dump_only=True)


class CardHitSchema(Schema):
    id = fields.String(dump_only=True)
    code = fields.String(dump_only=True)
    title = fields.String(dump_only=True)
    board_id = fields.String(dump_only=True)
    board_name = fields.String(dump_only=True)
    column_name = fields.String(dump_only=True)


class SearchResultSchema(Schema):
    boards = fields.List(fields.Nested(BoardHitSchema), dump_only=True)
    cards = fields.List(fields.Nested(CardHitSchema), dump_only=True)
