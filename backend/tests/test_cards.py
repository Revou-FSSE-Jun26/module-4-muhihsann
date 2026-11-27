"""Cards blueprint: R7.1-R7.5, R8.1-R8.3, R8.6, R8.7, R10.1 (card_assigned), R13.1, R13.2."""
from app.models import CARD_ASSIGNED, Board, BoardColumn, BoardMember, Card, Notification, ROLE_ADMIN
from app.utils.ordering import STEP
from tests.conftest import headers_for, make_user


def create(client, column, headers, **body):
    return client.post(f"/api/columns/{column.id}/cards", json={"title": "Task", **body}, headers=headers)


def move(client, card_id, headers, column_id, order):
    return client.patch(f"/api/cards/{card_id}/position",
                        json={"column_id": column_id, "order": order}, headers=headers)


def _second_column(db, board, name="Done", order=2048.0):
    col = BoardColumn(board_id=board.id, name=name, order=order)
    db.session.add(col)
    db.session.commit()
    return col


# --- create ---------------------------------------------------------------------

def test_create_first_card_gets_1024_then_appends(client, auth_headers, column, user):
    first = create(client, column, auth_headers, title="  First  ")
    second = create(client, column, auth_headers, title="Second")
    assert first.status_code == 201
    data = first.get_json()["data"]
    assert data["title"] == "First"
    assert data["order"] == STEP
    assert data["priority"] == "medium"
    assert data["assignee"] is None
    assert data["created_by"] == user.id
    assert data["completed_at"] is None
    assert second.get_json()["data"]["order"] == 2 * STEP


def test_create_card_with_all_fields_and_member_assignee(client, auth_headers, column, board, add_member, other_user):
    add_member(other_user)
    res = create(client, column, auth_headers, title="Ship", description="  notes ", priority="high",
                 assignee_id=other_user.id)
    assert res.status_code == 201
    data = res.get_json()["data"]
    assert data["description"] == "notes"
    assert data["priority"] == "high"
    assert data["assignee"] == {"id": other_user.id, "name": "Other"}

    note = Notification.query.filter_by(user_id=other_user.id).one()
    assert note.type == CARD_ASSIGNED
    assert note.card_id == data["id"]
    assert note.board_id == board.id


def test_create_card_assigned_to_self_sends_no_notification(client, auth_headers, column, user):
    create(client, column, auth_headers, assignee_id=user.id)
    assert Notification.query.count() == 0


def test_create_card_assignee_not_on_board_returns_400(client, auth_headers, column, other_user):
    res = create(client, column, auth_headers, assignee_id=other_user.id)
    assert res.status_code == 400
    assert "assignee_id" in res.get_json()["details"]
    assert Card.query.count() == 0


def test_create_card_validation_errors(client, auth_headers, column):
    assert create(client, column, auth_headers, title="   ").status_code == 400
    assert create(client, column, auth_headers, priority="critical").status_code == 400  # R20.3
    assert create(client, column, auth_headers, assignee_id="not-a-uuid").status_code == 400
    assert create(client, column, auth_headers, order=5).status_code == 400


def test_create_card_outsider_returns_403(client, other_user_headers, column):
    assert create(client, column, other_user_headers).status_code == 403


def test_create_card_in_deleted_column_returns_404(client, auth_headers, column, db):
    column.soft_delete()
    db.session.commit()
    assert create(client, column, auth_headers).status_code == 404


def test_create_card_requires_token(client, column):
    assert client.post(f"/api/columns/{column.id}/cards", json={"title": "X"}).status_code == 401


# --- update ---------------------------------------------------------------------

def test_update_card_fields(client, auth_headers, card):
    res = client.patch(f"/api/cards/{card.id}", json={"title": "New", "description": "D", "priority": "low"},
                       headers=auth_headers)
    assert res.status_code == 200
    data = res.get_json()["data"]
    assert (data["title"], data["description"], data["priority"]) == ("New", "D", "low")


def test_complete_and_uncomplete_card(client, auth_headers, card):
    done = client.patch(f"/api/cards/{card.id}", json={"is_completed": True}, headers=auth_headers).get_json()["data"]
    assert done["completed_at"] is not None

    again = client.patch(f"/api/cards/{card.id}", json={"is_completed": True}, headers=auth_headers).get_json()["data"]
    assert again["completed_at"] == done["completed_at"]

    undone = client.patch(f"/api/cards/{card.id}", json={"is_completed": False}, headers=auth_headers).get_json()["data"]
    assert undone["completed_at"] is None


def test_reassign_notifies_new_assignee_only_once(client, auth_headers, card, add_member, other_user):
    add_member(other_user)
    client.patch(f"/api/cards/{card.id}", json={"assignee_id": other_user.id}, headers=auth_headers)
    client.patch(f"/api/cards/{card.id}", json={"assignee_id": other_user.id, "title": "Same"}, headers=auth_headers)
    assert Notification.query.filter_by(user_id=other_user.id, type=CARD_ASSIGNED).count() == 1


def test_unassign_with_null(client, auth_headers, card, user, db):
    card.assignee_id = user.id
    db.session.commit()
    res = client.patch(f"/api/cards/{card.id}", json={"assignee_id": None}, headers=auth_headers)
    assert res.get_json()["data"]["assignee"] is None


def test_update_assignee_not_on_board_returns_400(client, auth_headers, card, other_user):
    res = client.patch(f"/api/cards/{card.id}", json={"assignee_id": other_user.id}, headers=auth_headers)
    assert res.status_code == 400


def test_update_card_empty_body_or_server_fields_return_400(client, auth_headers, card):
    assert client.patch(f"/api/cards/{card.id}", json={}, headers=auth_headers).status_code == 400
    assert client.patch(f"/api/cards/{card.id}", json={"created_by": "x"}, headers=auth_headers).status_code == 400
    assert client.patch(f"/api/cards/{card.id}", json={"column_id": "x"}, headers=auth_headers).status_code == 400


def test_update_card_outsider_returns_403(client, other_user_headers, card):
    assert client.patch(f"/api/cards/{card.id}", json={"title": "X"}, headers=other_user_headers).status_code == 403


# --- delete ---------------------------------------------------------------------

def test_delete_card(client, auth_headers, board, card, db):
    res = client.delete(f"/api/cards/{card.id}", headers=auth_headers)
    assert res.status_code == 200
    assert res.get_json() == {"data": {"id": card.id, "deleted": True}}
    db.session.expire_all()
    assert db.session.get(Card, card.id).deleted_at is not None
    assert client.patch(f"/api/cards/{card.id}", json={"title": "X"}, headers=auth_headers).status_code == 404


def test_delete_card_outsider_returns_403(client, other_user_headers, card):
    assert client.delete(f"/api/cards/{card.id}", headers=other_user_headers).status_code == 403


# --- move (CardPositionSchema) --------------------------------------------------

def test_move_card_to_other_column_persists_after_reload(client, auth_headers, board, column, card, db):
    done = _second_column(db, board)
    res = move(client, card.id, auth_headers, done.id, 1024.0)
    assert res.status_code == 200
    body = res.get_json()["data"]
    assert body["card"]["column_id"] == done.id
    assert body["card"]["order"] == 1024.0
    assert body["rebalanced"] == []

    # R8.6: a fresh GET (what a page reload does) shows the card in its new column.
    columns = client.get(f"/api/boards/{board.id}", headers=auth_headers).get_json()["data"]["columns"]
    by_name = {c["name"]: [k["id"] for k in c["cards"]] for c in columns}
    assert by_name == {"To Do": [], "Done": [card.id]}


def test_move_card_between_neighbours_uses_midpoint(client, auth_headers, column, user, db):
    a, b, c = (Card(column_id=column.id, title=t, order=o, created_by=user.id)
               for t, o in (("A", 1024.0), ("B", 2048.0), ("C", 3072.0)))
    db.session.add_all([a, b, c])
    db.session.commit()
    res = move(client, c.id, auth_headers, column.id, 1536.0)
    assert res.status_code == 200
    titles = [k.title for k in Card.active().filter_by(column_id=column.id).order_by(Card.order)]
    assert titles == ["A", "C", "B"]


def test_move_card_rebalances_when_gap_collapses(client, auth_headers, column, user, db):
    a = Card(column_id=column.id, title="A", order=1024.0, created_by=user.id)
    b = Card(column_id=column.id, title="B", order=2048.0, created_by=user.id)
    db.session.add_all([a, b])
    db.session.commit()
    res = move(client, b.id, auth_headers, column.id, 1024.0000000001)
    body = res.get_json()["data"]
    assert [r["order"] for r in body["rebalanced"]] == [STEP, 2 * STEP]
    assert [r["id"] for r in body["rebalanced"]] == [a.id, b.id]
    assert body["card"]["order"] == 2 * STEP


def test_move_card_schema_rejects_bad_input(client, auth_headers, column, card):
    assert move(client, card.id, auth_headers, "not-a-uuid", 10).status_code == 400
    assert move(client, card.id, auth_headers, column.id, 0).status_code == 400
    assert move(client, card.id, auth_headers, column.id, -1).status_code == 400
    assert client.patch(f"/api/cards/{card.id}/position", json={"column_id": column.id},
                        headers=auth_headers).status_code == 400
    res = move(client, card.id, auth_headers, column.id, "abc")
    assert res.status_code == 400
    assert "order" in res.get_json()["details"]


def test_move_card_to_column_on_other_board_returns_400(client, auth_headers, user, card, db):
    other = Board(name="Other", owner_id=user.id)
    db.session.add(other)
    db.session.flush()
    db.session.add(BoardMember(board_id=other.id, user_id=user.id, role=ROLE_ADMIN))
    foreign = BoardColumn(board_id=other.id, name="F", order=1024.0)
    db.session.add(foreign)
    db.session.commit()

    res = move(client, card.id, auth_headers, foreign.id, 1024.0)
    assert res.status_code == 400
    assert "column_id" in res.get_json()["details"]
    db.session.expire_all()
    assert db.session.get(Card, card.id).column_id != foreign.id


def test_move_card_to_deleted_or_unknown_column_returns_400(client, auth_headers, board, card, db):
    gone = _second_column(db, board, name="Gone")
    gone.soft_delete()
    db.session.commit()
    assert move(client, card.id, auth_headers, gone.id, 10).status_code == 400
    assert move(client, card.id, auth_headers, "00000000-0000-0000-0000-000000000000", 10).status_code == 400


def test_move_card_outsider_returns_403(client, other_user_headers, column, card):
    assert move(client, card.id, other_user_headers, column.id, 10).status_code == 403


def test_move_card_requires_token(client, column, card):
    res = client.patch(f"/api/cards/{card.id}/position", json={"column_id": column.id, "order": 10})
    assert res.status_code == 401


# --- My Tasks: GET /api/cards?assignee=me ---------------------------------------

def test_my_tasks_lists_assigned_cards_with_board_and_column(client, board, column, user, add_member, db):
    me = make_user(name="Me", email="me@example.com")
    add_member(me)
    mine = Card(column_id=column.id, title="Mine", order=1024.0, created_by=user.id, assignee_id=me.id)
    theirs = Card(column_id=column.id, title="Theirs", order=2048.0, created_by=user.id, assignee_id=user.id)
    db.session.add_all([mine, theirs])
    db.session.commit()

    res = client.get("/api/cards?assignee=me", headers=headers_for(me))
    assert res.status_code == 200
    data = res.get_json()["data"]
    assert len(data) == 1
    assert data[0]["id"] == mine.id
    assert data[0]["board_id"] == board.id
    assert data[0]["board_name"] == "Launch"
    assert data[0]["column_name"] == "To Do"
    assert data[0]["assignee"] == {"id": me.id, "name": "Me"}


def test_my_tasks_excludes_deleted_and_left_boards(client, board, column, user, add_member, db):
    me = make_user(name="Me", email="me@example.com")
    add_member(me)
    deleted_card = Card(column_id=column.id, title="Deleted", order=1024.0, created_by=user.id, assignee_id=me.id)
    kept = Card(column_id=column.id, title="Kept", order=2048.0, created_by=user.id, assignee_id=me.id)
    db.session.add_all([deleted_card, kept])
    db.session.flush()
    deleted_card.soft_delete()
    db.session.commit()
    assert [c["title"] for c in client.get("/api/cards?assignee=me", headers=headers_for(me)).get_json()["data"]] == ["Kept"]

    BoardMember.active().filter_by(board_id=board.id, user_id=me.id).one().soft_delete()
    db.session.commit()
    assert client.get("/api/cards?assignee=me", headers=headers_for(me)).get_json()["data"] == []


def test_my_tasks_empty_list(client, auth_headers):
    res = client.get("/api/cards?assignee=me", headers=auth_headers)
    assert res.status_code == 200
    assert res.get_json() == {"data": []}


def test_my_tasks_requires_assignee_me(client, auth_headers):
    assert client.get("/api/cards", headers=auth_headers).status_code == 400
    assert client.get("/api/cards?assignee=bob", headers=auth_headers).status_code == 400
    assert client.get("/api/cards?assignee=me&extra=1", headers=auth_headers).status_code == 400


def test_my_tasks_requires_token(client):
    assert client.get("/api/cards?assignee=me").status_code == 401
