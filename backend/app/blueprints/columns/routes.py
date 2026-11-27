"""Column routes (BE-02, BE-08)."""
from flask import request
from flask_jwt_extended import jwt_required

from app.blueprints.columns import columns_bp
from app.blueprints.columns import service as column_service
from app.blueprints.columns.schema import (
    ColumnNameSchema,
    ColumnReorderSchema,
    ColumnSchema,
    ColumnUpdateSchema,
)
from app.utils.auth import current_user_id
from app.utils.responses import deleted, success


def _body():
    return request.get_json(silent=True) or {}


@columns_bp.post("/boards/<board_id>/columns")
@jwt_required()
def create_column(board_id):
    data = ColumnNameSchema().load(_body())
    column = column_service.create_column(board_id, current_user_id(), data["name"])
    return success(ColumnSchema().dump(column), 201)


@columns_bp.patch("/boards/<board_id>/columns/reorder")
@jwt_required()
def reorder_columns(board_id):
    data = ColumnReorderSchema().load(_body())
    columns = column_service.reorder_columns(board_id, current_user_id(), data["columns"])
    return success(ColumnSchema(many=True).dump(columns))


@columns_bp.patch("/columns/<column_id>")
@jwt_required()
def update_column(column_id):
    data = ColumnUpdateSchema().load(_body())
    column = column_service.update_column(column_id, current_user_id(), data)
    return success(ColumnSchema().dump(column))


@columns_bp.delete("/columns/<column_id>")
@jwt_required()
def delete_column(column_id):
    return deleted(column_service.delete_column(column_id, current_user_id()))
