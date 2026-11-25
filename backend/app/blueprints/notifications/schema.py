"""Notification schemas (BE-06, BE-07)."""
from marshmallow import RAISE, Schema, fields, validate

MAX_PER_PAGE = 100


# --- input ---------------------------------------------------------------------

class NotificationQuerySchema(Schema):
    """Query string of GET /api/notifications (R10.2, R10.3)."""

    class Meta:
        unknown = RAISE

    page = fields.Integer(load_default=1, validate=validate.Range(min=1))
    per_page = fields.Integer(load_default=20, validate=validate.Range(min=1, max=MAX_PER_PAGE))


# --- output --------------------------------------------------------------------

class NotificationSchema(Schema):
    id = fields.String(dump_only=True)
    type = fields.String(dump_only=True)
    message = fields.String(dump_only=True)
    board_id = fields.String(dump_only=True, allow_none=True)
    card_id = fields.String(dump_only=True, allow_none=True)
    is_read = fields.Boolean(dump_only=True)
    created_at = fields.DateTime(dump_only=True)


class NotificationPageSchema(Schema):
    items = fields.List(fields.Nested(NotificationSchema), dump_only=True)
    page = fields.Integer(dump_only=True)
    per_page = fields.Integer(dump_only=True)
    total = fields.Integer(dump_only=True)
    unread_count = fields.Integer(dump_only=True)
