"""Column schemas (BE-06, BE-07)."""
from marshmallow import RAISE, Schema, ValidationError, fields, pre_load, validate, validates_schema

from app.blueprints.cards.schema import CardSchema
from app.models import COLORS


def _positive_float():
    return fields.Float(required=True, allow_nan=False,
                        validate=validate.Range(min=0, min_inclusive=False))


# --- input ---------------------------------------------------------------------

class ColumnNameSchema(Schema):
    """Used for both create and rename: the only writable field is the name."""

    class Meta:
        unknown = RAISE

    name = fields.String(required=True, validate=validate.Length(min=1, max=100))

    @pre_load
    def strip(self, data, **kwargs):
        if isinstance(data, dict) and isinstance(data.get("name"), str):
            data = {**data, "name": data["name"].strip()}
        return data


class ColumnUpdateSchema(Schema):
    """PATCH /api/columns/<id>: name and/or colour (R6.2, R20.7)."""

    class Meta:
        unknown = RAISE

    name = fields.String(validate=validate.Length(min=1, max=100))
    color = fields.String(validate=validate.OneOf(COLORS))

    @pre_load
    def strip(self, data, **kwargs):
        if isinstance(data, dict) and isinstance(data.get("name"), str):
            data = {**data, "name": data["name"].strip()}
        return data

    @validates_schema
    def require_one_field(self, data, **kwargs):
        if not data:
            raise ValidationError("Provide name or color to update.")


class ColumnOrderSchema(Schema):
    class Meta:
        unknown = RAISE

    id = fields.UUID(required=True)
    order = _positive_float()


class ColumnReorderSchema(Schema):
    class Meta:
        unknown = RAISE

    columns = fields.List(fields.Nested(ColumnOrderSchema), required=True,
                          validate=validate.Length(min=1, max=200))

    @validates_schema
    def unique_ids(self, data, **kwargs):
        ids = [item["id"] for item in data.get("columns", [])]
        if len(ids) != len(set(ids)):
            raise ValidationError("Each column may appear only once.", "columns")


# --- output --------------------------------------------------------------------

class ColumnSchema(Schema):
    id = fields.String(dump_only=True)
    board_id = fields.String(dump_only=True)
    name = fields.String(dump_only=True)
    color = fields.String(dump_only=True)
    order = fields.Float(dump_only=True)
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)


class ColumnWithCardsSchema(ColumnSchema):
    cards = fields.List(fields.Nested(CardSchema), dump_only=True)
