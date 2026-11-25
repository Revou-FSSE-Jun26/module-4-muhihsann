"""Analytics schemas. The route takes no body or query, so there are only output schemas (BE-07)."""
from marshmallow import Schema, fields


class ColumnCountSchema(Schema):
    column_id = fields.String(dump_only=True)
    column_name = fields.String(dump_only=True)
    card_count = fields.Integer(dump_only=True)


class MemberActivitySchema(Schema):
    user_id = fields.String(dump_only=True)
    name = fields.String(dump_only=True)
    cards_created = fields.Integer(dump_only=True)
    cards_assigned = fields.Integer(dump_only=True)
    comments = fields.Integer(dump_only=True)


class AnalyticsSchema(Schema):
    cards_per_column = fields.List(fields.Nested(ColumnCountSchema), dump_only=True)
    completed_this_week = fields.Integer(dump_only=True)
    week_start = fields.DateTime(dump_only=True)
    member_activity = fields.List(fields.Nested(MemberActivitySchema), dump_only=True)
