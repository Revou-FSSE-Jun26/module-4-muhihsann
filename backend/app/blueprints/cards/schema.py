"""Card schemas (BE-06, BE-07)."""
from marshmallow import RAISE, Schema, ValidationError, fields, pre_load, validate, validates_schema

from app.models import PRIORITIES

TITLE = validate.Length(min=1, max=200)
DESCRIPTION = validate.Length(max=5000)


def _clean_text(data):
    """Trim title and description. A blank description is stored as null."""
    if not isinstance(data, dict):
        return data
    data = dict(data)
    if isinstance(data.get("title"), str):
        data["title"] = data["title"].strip()
    if isinstance(data.get("description"), str):
        data["description"] = data["description"].strip() or None
    return data


# --- input ---------------------------------------------------------------------

class CardCreateSchema(Schema):
    class Meta:
        unknown = RAISE

    title = fields.String(required=True, validate=TITLE)
    description = fields.String(load_default=None, allow_none=True, validate=DESCRIPTION)
    priority = fields.String(load_default="medium", validate=validate.OneOf(PRIORITIES))
    due_date = fields.Date(load_default=None, allow_none=True)  # YYYY-MM-DD (R20.4)
    assignee_id = fields.UUID(load_default=None, allow_none=True)

    @pre_load
    def clean(self, data, **kwargs):
        return _clean_text(data)


class CardUpdateSchema(Schema):
    class Meta:
        unknown = RAISE

    title = fields.String(validate=TITLE)
    description = fields.String(allow_none=True, validate=DESCRIPTION)
    priority = fields.String(validate=validate.OneOf(PRIORITIES))
    due_date = fields.Date(allow_none=True)  # null clears the due date
    assignee_id = fields.UUID(allow_none=True)  # null unassigns
    is_completed = fields.Boolean()

    @pre_load
    def clean(self, data, **kwargs):
        return _clean_text(data)

    @validates_schema
    def require_one_field(self, data, **kwargs):
        if not data:
            raise ValidationError("Provide at least one field to update.")


class CardPositionSchema(Schema):
    """Body of PATCH /api/cards/<id>/position (R8.1, R8.2)."""

    class Meta:
        unknown = RAISE

    column_id = fields.UUID(required=True)
    order = fields.Float(required=True, allow_nan=False,
                         validate=validate.Range(min=0, min_inclusive=False))


class CardListQuerySchema(Schema):
    """Query string of GET /api/cards. Only assignee=me is supported (R13.1, R13.2)."""

    class Meta:
        unknown = RAISE

    assignee = fields.String(required=True, validate=validate.OneOf(["me"]))


# --- output --------------------------------------------------------------------

class UserRefSchema(Schema):
    id = fields.String()
    name = fields.String()


class CardSchema(Schema):
    id = fields.String(dump_only=True)
    column_id = fields.String(dump_only=True)
    number = fields.Integer(dump_only=True)
    code = fields.String(dump_only=True)  # e.g. WEB-145 (R20.2)
    title = fields.String(dump_only=True)
    description = fields.String(dump_only=True, allow_none=True)
    priority = fields.String(dump_only=True)
    due_date = fields.Date(dump_only=True, allow_none=True)
    comment_count = fields.Integer(dump_only=True)
    assignee = fields.Nested(UserRefSchema, dump_only=True, allow_none=True)
    created_by = fields.String(dump_only=True)
    completed_at = fields.DateTime(dump_only=True, allow_none=True)
    order = fields.Float(dump_only=True)
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)


class RebalancedSchema(Schema):
    id = fields.String(dump_only=True)
    order = fields.Float(dump_only=True)


class CardMoveResultSchema(Schema):
    card = fields.Nested(CardSchema, dump_only=True)
    rebalanced = fields.List(fields.Nested(RebalancedSchema), dump_only=True)


# --- calendar (R24) --------------------------------------------------------------

MAX_CALENDAR_DAYS = 62


class CalendarQuerySchema(Schema):
    """Query string of GET /api/calendar."""

    class Meta:
        unknown = RAISE

    start = fields.Date(required=True, data_key="from")
    end = fields.Date(required=True, data_key="to")
    board_id = fields.UUID(load_default=None)

    @validates_schema
    def check_range(self, data, **kwargs):
        if data["end"] < data["start"]:
            raise ValidationError("'to' must not be before 'from'.", "to")
        if (data["end"] - data["start"]).days > MAX_CALENDAR_DAYS:
            raise ValidationError(f"The range can be at most {MAX_CALENDAR_DAYS} days.", "to")


# --- time tracking (R21) ---------------------------------------------------------

class TimeEntryCreateSchema(Schema):
    class Meta:
        unknown = RAISE

    minutes = fields.Integer(required=True, strict=True, validate=validate.Range(min=1, max=1440))
    note = fields.String(load_default=None, allow_none=True, validate=validate.Length(max=200))

    @pre_load
    def clean(self, data, **kwargs):
        if isinstance(data, dict) and isinstance(data.get("note"), str):
            data = {**data, "note": data["note"].strip() or None}
        return data


class TimeEntrySchema(Schema):
    id = fields.String(dump_only=True)
    card_id = fields.String(dump_only=True)
    minutes = fields.Integer(dump_only=True)
    note = fields.String(dump_only=True, allow_none=True)
    author = fields.Nested(UserRefSchema, dump_only=True)
    logged_at = fields.DateTime(dump_only=True)


class TimeListSchema(Schema):
    items = fields.List(fields.Nested(TimeEntrySchema), dump_only=True)
    total_minutes = fields.Integer(dump_only=True)
    my_week_minutes = fields.Integer(dump_only=True)
