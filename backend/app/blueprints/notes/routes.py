"""Board note routes (BE-02, BE-08)."""
from flask import request
from flask_jwt_extended import jwt_required

from app.blueprints.notes import notes_bp
from app.blueprints.notes import service as note_service
from app.blueprints.notes.schema import NoteCreateSchema, NoteSchema, NoteUpdateSchema
from app.utils.auth import current_user_id
from app.utils.responses import deleted, success


def _body():
    return request.get_json(silent=True) or {}


@notes_bp.get("/boards/<board_id>/notes")
@jwt_required()
def list_notes(board_id):
    return success(NoteSchema(many=True).dump(note_service.list_notes(board_id, current_user_id())))


@notes_bp.post("/boards/<board_id>/notes")
@jwt_required()
def create_note(board_id):
    data = NoteCreateSchema().load(_body())
    return success(NoteSchema().dump(note_service.create_note(board_id, current_user_id(), data)), 201)


@notes_bp.patch("/notes/<note_id>")
@jwt_required()
def update_note(note_id):
    data = NoteUpdateSchema().load(_body())
    return success(NoteSchema().dump(note_service.update_note(note_id, current_user_id(), data)))


@notes_bp.delete("/notes/<note_id>")
@jwt_required()
def delete_note(note_id):
    return deleted(note_service.delete_note(note_id, current_user_id()))
