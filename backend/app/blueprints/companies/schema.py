"""Company schemas (BE-06, BE-07)."""
from marshmallow import RAISE, Schema, fields, pre_load, validate


class CompanyNameSchema(Schema):
    """Create and rename: the only writable field is the name (R27.1, R27.3)."""

    class Meta:
        unknown = RAISE

    name = fields.String(required=True, validate=validate.Length(min=1, max=100))

    @pre_load
    def strip(self, data, **kwargs):
        if isinstance(data, dict) and isinstance(data.get("name"), str):
            data = {**data, "name": data["name"].strip()}
        return data


class LinkedBoardSchema(Schema):
    id = fields.String(dump_only=True)
    name = fields.String(dump_only=True)


class CompanySchema(Schema):
    id = fields.String(dump_only=True)
    name = fields.String(dump_only=True)
    created_at = fields.DateTime(dump_only=True)
    boards = fields.List(fields.Nested(LinkedBoardSchema), dump_only=True)
