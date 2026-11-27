"""Board roles: Admin has full access, User (role "member") can add and move cards (R19)."""
import pytest

from app.models import ROLE_ADMIN, BoardColumn, Card, Comment
from tests.conftest import headers_for, make_user


@pytest.fixture
def user_role(add_member):
    """A board member with the User role (stored as "member")."""
    member = make_user(name="Uma", email="uma@example.com")
    add_member(member)
    return member


@pytest.fixture
def uh(user_role):
    return headers_for(user_role)


@pytest.fixture
def done(board, db):
    col = BoardColumn(board_id=board.id, name="Done", order=2048.0)
    db.session.add(col)
    db.session.commit()
    return col


# --- R19.2: what a User CAN do ------------------------------------------------

def test_user_can_create_a_card(client, uh, column):
    res = client.post(f"/api/columns/{column.id}/cards", json={"title": "From a User"}, headers=uh)
    assert res.status_code == 201


def test_user_can_move_a_card(client, uh, card, done):
    res = client.patch(f"/api/cards/{card.id}/position", json={"column_id": done.id, "order": 1024.0}, headers=uh)
    assert res.status_code == 200
    assert res.get_json()["data"]["card"]["column_id"] == done.id


def test_user_can_read_the_board(client, uh, board):
    assert client.get(f"/api/boards/{board.id}", headers=uh).status_code == 200


# --- R19.3: card details and delete are Admin-only -----------------------------

def test_user_cannot_edit_card_details(client, uh, card):
    res = client.patch(f"/api/cards/{card.id}", json={"title": "Renamed"}, headers=uh)
    assert res.status_code == 403
    assert "error" in res.get_json()
    assert Card.active().filter_by(id=card.id).one().title == "Write specs"


def test_user_cannot_mark_card_complete(client, uh, card):
    assert client.patch(f"/api/cards/{card.id}", json={"is_completed": True}, headers=uh).status_code == 403


def test_user_cannot_delete_a_card(client, uh, card):
    assert client.delete(f"/api/cards/{card.id}", headers=uh).status_code == 403
    assert Card.active().filter_by(id=card.id).first() is not None


def test_user_cannot_delete_a_card_they_created(client, uh, column, user_role, db):
    own = Card(column_id=column.id, title="Mine", order=2048.0, created_by=user_role.id)
    db.session.add(own)
    db.session.commit()
    assert client.delete(f"/api/cards/{own.id}", headers=uh).status_code == 403


# --- R19.4: columns are Admin-only ---------------------------------------------

def test_user_cannot_manage_columns(client, uh, board, column):
    assert client.post(f"/api/boards/{board.id}/columns", json={"name": "X"}, headers=uh).status_code == 403
    assert client.patch(f"/api/columns/{column.id}", json={"name": "X"}, headers=uh).status_code == 403
    assert client.delete(f"/api/columns/{column.id}", headers=uh).status_code == 403
    res = client.patch(f"/api/boards/{board.id}/columns/reorder",
                       json={"columns": [{"id": column.id, "order": 10}]}, headers=uh)
    assert res.status_code == 403
    assert BoardColumn.active().filter_by(id=column.id).one().name == "To Do"


# --- R19.5: Admin can do all of it ---------------------------------------------

def test_admin_can_edit_delete_and_manage_columns(client, auth_headers, board, column, card):
    assert client.patch(f"/api/cards/{card.id}", json={"title": "Renamed"}, headers=auth_headers).status_code == 200
    assert client.patch(f"/api/columns/{column.id}", json={"name": "Doing"}, headers=auth_headers).status_code == 200
    assert client.delete(f"/api/cards/{card.id}", headers=auth_headers).status_code == 200
    assert client.post(f"/api/boards/{board.id}/columns", json={"name": "Done"}, headers=auth_headers).status_code == 201


def test_promoted_user_gains_admin_rights(client, auth_headers, board, card, user_role, uh):
    client.patch(f"/api/boards/{board.id}/members/{user_role.id}", json={"role": ROLE_ADMIN}, headers=auth_headers)
    assert client.delete(f"/api/cards/{card.id}", headers=uh).status_code == 200


# --- R19.6: comments stay open; edit/delete stay author-only for both roles -----

def test_user_can_comment_and_edit_own_comment(client, uh, card):
    created = client.post(f"/api/cards/{card.id}/comments", json={"content": "On it"}, headers=uh)
    assert created.status_code == 201
    cid = created.get_json()["data"]["id"]
    assert client.patch(f"/api/comments/{cid}", json={"content": "Done"}, headers=uh).status_code == 200


def test_admin_cannot_edit_a_users_comment(client, auth_headers, card, user_role, db):
    theirs = Comment(card_id=card.id, user_id=user_role.id, content="mine")
    db.session.add(theirs)
    db.session.commit()
    assert client.patch(f"/api/comments/{theirs.id}", json={"content": "x"}, headers=auth_headers).status_code == 403


# --- outsiders still get 403 on everything --------------------------------------

def test_outsider_cannot_create_or_move(client, other_user_headers, column, card):
    assert client.post(f"/api/columns/{column.id}/cards", json={"title": "x"}, headers=other_user_headers).status_code == 403
    res = client.patch(f"/api/cards/{card.id}/position", json={"column_id": column.id, "order": 5}, headers=other_user_headers)
    assert res.status_code == 403
