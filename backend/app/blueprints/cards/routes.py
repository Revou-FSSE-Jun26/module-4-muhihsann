"""Card routes (BE-02, BE-08)."""
from flask import request
from flask_jwt_extended import jwt_required

from app.blueprints.cards import cards_bp
from app.blueprints.cards import service as card_service
from app.blueprints.cards.schema import (
    CalendarQuerySchema,
    TimeEntryCreateSchema,
    TimeEntrySchema,
    TimeListSchema,
    CardCreateSchema,
    CardListQuerySchema,
    CardMoveResultSchema,
    CardPositionSchema,
    CardSchema,
    CardUpdateSchema,
)
from app.utils.auth import current_user_id
from app.utils.responses import deleted, success


def _body():
    return request.get_json(silent=True) or {}


@cards_bp.get("/cards")
@jwt_required()
def list_my_cards():
    CardListQuerySchema().load(request.args.to_dict())
    rows = card_service.list_my_cards(current_user_id())
    schema = CardSchema()
    return success([
        {**schema.dump(card), "board_id": board_id, "board_name": board_name, "column_name": column_name}
        for card, board_id, board_name, column_name in rows
    ])


@cards_bp.post("/columns/<column_id>/cards")
@jwt_required()
def create_card(column_id):
    data = CardCreateSchema().load(_body())
    card = card_service.create_card(column_id, current_user_id(), data)
    return success(CardSchema().dump(card), 201)


@cards_bp.patch("/cards/<card_id>")
@jwt_required()
def update_card(card_id):
    data = CardUpdateSchema().load(_body())
    card = card_service.update_card(card_id, current_user_id(), data)
    return success(CardSchema().dump(card))


@cards_bp.delete("/cards/<card_id>")
@jwt_required()
def delete_card(card_id):
    return deleted(card_service.delete_card(card_id, current_user_id()))


@cards_bp.patch("/cards/<card_id>/position")
@jwt_required()
def move_card(card_id):
    data = CardPositionSchema().load(_body())
    card, rebalanced = card_service.move_card(card_id, current_user_id(), data)
    return success(CardMoveResultSchema().dump({"card": card, "rebalanced": rebalanced}))


@cards_bp.get("/calendar")
@jwt_required()
def calendar():
    query = CalendarQuerySchema().load(request.args.to_dict())
    rows = card_service.list_calendar(current_user_id(), query["start"], query["end"], query["board_id"])
    schema = CardSchema()
    return success([
        {**schema.dump(card), "board_id": board_id, "board_name": board_name,
         "column_name": column_name, "column_color": column_color}
        for card, board_id, board_name, column_name, column_color in rows
    ])


@cards_bp.post("/cards/<card_id>/time")
@jwt_required()
def log_time(card_id):
    data = TimeEntryCreateSchema().load(_body())
    entry = card_service.log_time(card_id, current_user_id(), data)
    return success(TimeEntrySchema().dump(entry), 201)


@cards_bp.get("/cards/<card_id>/time")
@jwt_required()
def list_time(card_id):
    return success(TimeListSchema().dump(card_service.list_time(card_id, current_user_id())))
