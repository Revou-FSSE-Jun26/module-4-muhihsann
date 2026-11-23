"""Tests for Phase A: error envelope, models, ordering, and permission helpers (tasks 2-4)."""
import uuid

import pytest
from sqlalchemy.exc import IntegrityError

from app.errors import ForbiddenError, NotFoundError
from app.models import BoardColumn, Card, User
from app.utils.ordering import MIN_GAP, STEP, needs_rebalance, next_order, rebalance
from app.utils.permissions import require_admin, require_card_member, require_member
from tests.conftest import make_user


# --- Task 2: response envelope -------------------------------------------------

def test_unknown_url_returns_error_envelope(client):
    res = client.get("/api/does-not-exist")
    assert res.status_code == 404
    assert set(res.get_json()) == {"error"}


def test_wrong_method_returns_error_envelope(app, client):
    @app.get("/api/_probe")
    def probe():
        return {"data": "ok"}

    res = client.delete("/api/_probe")
    assert res.status_code == 405
    assert "error" in res.get_json()


# --- Task 3: models ------------------------------------------------------------

def test_base_model_gives_uuid_and_timestamps(card):
    assert uuid.UUID(card.id)
    assert card.created_at is not None
    assert card.updated_at is not None
    assert card.deleted_at is None


def test_card_order_is_float_column():
    assert Card.__table__.c.order.type.python_type is float


def test_password_is_stored_hashed(user):
    assert user.password_hash != "password123"
    assert user.check_password("password123")
    assert not user.check_password("wrong")
    assert "password" not in User.__table__.c


def test_email_is_unique(user, db):
    db.session.add(User(name="Dup", email=user.email, password_hash="x"))
    with pytest.raises(IntegrityError):
        db.session.commit()


def test_card_order_must_be_positive(column, user, db):
    db.session.add(Card(column_id=column.id, title="Bad", order=0, created_by=user.id))
    with pytest.raises(IntegrityError):
        db.session.commit()


def test_active_excludes_soft_deleted(card, db):
    card.soft_delete()
    db.session.commit()
    assert Card.active().filter_by(id=card.id).first() is None
    assert db.session.get(Card, card.id) is not None


# --- Task 4: ordering helpers --------------------------------------------------

def test_next_order_is_step_for_empty_column(column):
    assert next_order(Card, column_id=column.id) == STEP


def test_next_order_appends_after_max_ignoring_deleted(card, column, user, db):
    deleted = Card(column_id=column.id, title="Gone", order=99999.0, created_by=user.id)
    deleted.soft_delete()
    db.session.add(deleted)
    db.session.commit()
    assert next_order(Card, column_id=column.id) == card.order + STEP


def test_needs_rebalance_only_when_gap_is_tiny():
    assert needs_rebalance(1024.0 + MIN_GAP / 2, [1024.0, 2048.0])
    assert not needs_rebalance(1536.0, [1024.0, 2048.0])


def test_rebalance_renumbers_in_sequence(board, db):
    cols = [BoardColumn(board_id=board.id, name=f"C{i}", order=o) for i, o in enumerate([1.0, 1.0000001, 5.0])]
    db.session.add_all(cols)
    db.session.commit()
    result = rebalance(cols)
    assert [r["order"] for r in result] == [STEP, 2 * STEP, 3 * STEP]


# --- Task 4: permission helpers ------------------------------------------------

def test_require_member_allows_member(board, user):
    found, membership = require_member(board.id, user.id)
    assert found.id == board.id
    assert membership.role == "admin"


def test_require_member_rejects_outsider(board, other_user):
    with pytest.raises(ForbiddenError):
        require_member(board.id, other_user.id)


def test_require_member_404_for_deleted_board(board, user, db):
    board.soft_delete()
    db.session.commit()
    with pytest.raises(NotFoundError):
        require_member(board.id, user.id)


def test_require_admin_rejects_plain_member(board, add_member):
    member = make_user(name="Member", email="member@example.com")
    add_member(member)
    with pytest.raises(ForbiddenError):
        require_admin(board.id, member.id)


def test_require_card_member_404_when_column_deleted(card, column, user, db):
    column.soft_delete()
    db.session.commit()
    with pytest.raises(NotFoundError):
        require_card_member(card.id, user.id)
