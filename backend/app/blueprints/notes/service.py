"""Board notes (R26). Members read and write; the author or an Admin edits and deletes (BE-09)."""
from sqlalchemy.orm import selectinload

from app.errors import ForbiddenError, NotFoundError
from app.extensions import db
from app.models import ROLE_ADMIN, Note
from app.utils.permissions import require_member


def list_notes(board_id, user_id):
    require_member(board_id, user_id)
    return (Note.active()
            .filter_by(board_id=board_id)
            .options(selectinload(Note.author))
            .order_by(Note.created_at.desc(), Note.id.desc())
            .all())


def create_note(board_id, user_id, data):
    require_member(board_id, user_id)
    note = Note(board_id=board_id, user_id=user_id, title=data["title"], content=data["content"])
    db.session.add(note)
    db.session.commit()
    return note


def _editable_note(note_id, user_id):
    """404 if the note or its board is gone, 403 if not a member or neither author nor Admin (R26.3)."""
    note = Note.active().filter_by(id=note_id).first()
    if note is None:
        raise NotFoundError("Note not found")
    _, membership = require_member(note.board_id, user_id)
    if note.user_id != user_id and membership.role != ROLE_ADMIN:
        raise ForbiddenError("Only the author or a board admin can change this note")
    return note


def update_note(note_id, user_id, data):
    note = _editable_note(note_id, user_id)
    for field in ("title", "content"):
        if field in data:
            setattr(note, field, data[field])
    db.session.commit()
    return note


def delete_note(note_id, user_id):
    note = _editable_note(note_id, user_id)
    note.soft_delete()
    db.session.commit()
    return note.id
