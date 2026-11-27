"""Boards blueprint: R4.1-R4.6, R5.1, NFR-2."""
from contextlib import contextmanager

from sqlalchemy import event

from app.models import ROLE_ADMIN, Board, BoardColumn, BoardMember, Card
from tests.conftest import headers_for, make_user


@contextmanager
def count_queries(db):
    """Count SQL statements sent to the database inside the block."""
    statements = []

    def before_execute(conn, cursor, statement, params, context, executemany):
        statements.append(statement)

    engine = db.engine
    event.listen(engine, "before_cursor_execute", before_execute)
    try:
        yield statements
    finally:
        event.remove(engine, "before_cursor_execute", before_execute)


# --- create ---------------------------------------------------------------------

def test_create_board_makes_creator_admin(client, auth_headers, user):
    res = client.post("/api/boards", json={"name": "  Launch  "}, headers=auth_headers)
    assert res.status_code == 201
    data = res.get_json()["data"]
    assert data["name"] == "Launch"
    assert data["my_role"] == "admin"
    assert data["member_count"] == 1
    assert data["owner_id"] == user.id

    membership = BoardMember.active().filter_by(board_id=data["id"], user_id=user.id).one()
    assert membership.role == ROLE_ADMIN


def test_create_board_blank_name_returns_400(client, auth_headers):
    res = client.post("/api/boards", json={"name": "   "}, headers=auth_headers)
    assert res.status_code == 400
    assert "name" in res.get_json()["details"]


def test_create_board_rejects_unknown_fields(client, auth_headers, other_user):
    res = client.post("/api/boards", json={"name": "X", "owner_id": other_user.id}, headers=auth_headers)
    assert res.status_code == 400


def test_create_board_requires_token(client):
    assert client.post("/api/boards", json={"name": "X"}).status_code == 401


# --- list -----------------------------------------------------------------------

def test_list_boards_returns_only_my_active_boards(client, auth_headers, user, other_user, board, db):
    mine_deleted = Board(name="Old", owner_id=user.id)
    theirs = Board(name="Theirs", owner_id=other_user.id)
    db.session.add_all([mine_deleted, theirs])
    db.session.flush()
    db.session.add_all([
        BoardMember(board_id=mine_deleted.id, user_id=user.id, role=ROLE_ADMIN),
        BoardMember(board_id=theirs.id, user_id=other_user.id, role=ROLE_ADMIN),
    ])
    mine_deleted.soft_delete()
    db.session.commit()

    res = client.get("/api/boards", headers=auth_headers)
    assert res.status_code == 200
    data = res.get_json()["data"]
    assert [b["id"] for b in data] == [board.id]
    assert data[0]["my_role"] == "admin"
    assert data[0]["member_count"] == 1


def test_list_boards_shows_member_role_and_count(client, board, add_member):
    member = make_user(name="Member", email="member@example.com")
    add_member(member)
    data = client.get("/api/boards", headers=headers_for(member)).get_json()["data"]
    assert data[0]["my_role"] == "member"
    assert data[0]["member_count"] == 2


def test_list_boards_hides_board_after_member_removed(client, board, add_member, db):
    member = make_user(name="Member", email="member@example.com")
    add_member(member)
    BoardMember.active().filter_by(board_id=board.id, user_id=member.id).one().soft_delete()
    db.session.commit()
    assert client.get("/api/boards", headers=headers_for(member)).get_json()["data"] == []


# --- detail ---------------------------------------------------------------------

def test_get_board_returns_nested_columns_and_cards_sorted(client, auth_headers, board, user, db):
    done = BoardColumn(board_id=board.id, name="Done", order=2048.0)
    todo = BoardColumn(board_id=board.id, name="To Do", order=1024.0)
    db.session.add_all([done, todo])
    db.session.flush()
    db.session.add_all([
        Card(column_id=todo.id, title="Second", order=2048.0, created_by=user.id),
        Card(column_id=todo.id, title="First", order=1024.0, created_by=user.id, assignee_id=user.id),
    ])
    db.session.commit()

    res = client.get(f"/api/boards/{board.id}", headers=auth_headers)
    assert res.status_code == 200
    data = res.get_json()["data"]
    assert data["my_role"] == "admin"
    assert [c["name"] for c in data["columns"]] == ["To Do", "Done"]
    assert [c["title"] for c in data["columns"][0]["cards"]] == ["First", "Second"]
    assert data["columns"][0]["cards"][0]["assignee"] == {"id": user.id, "name": user.name}
    assert data["columns"][1]["cards"] == []


def test_get_board_hides_deleted_columns_and_cards(client, auth_headers, board, column, card, user, db):
    gone_column = BoardColumn(board_id=board.id, name="Gone", order=2048.0)
    gone_card = Card(column_id=column.id, title="Gone card", order=2048.0, created_by=user.id)
    db.session.add_all([gone_column, gone_card])
    db.session.flush()
    gone_column.soft_delete()
    gone_card.soft_delete()
    db.session.commit()

    data = client.get(f"/api/boards/{board.id}", headers=auth_headers).get_json()["data"]
    assert [c["name"] for c in data["columns"]] == ["To Do"]
    assert [c["title"] for c in data["columns"][0]["cards"]] == [card.title]


def test_get_board_non_member_returns_403(client, other_user_headers, board):
    res = client.get(f"/api/boards/{board.id}", headers=other_user_headers)
    assert res.status_code == 403
    assert "error" in res.get_json()


def test_get_board_unknown_returns_404(client, auth_headers):
    assert client.get("/api/boards/00000000-0000-0000-0000-000000000000", headers=auth_headers).status_code == 404


def test_get_board_deleted_returns_404(client, auth_headers, board, db):
    board.soft_delete()
    db.session.commit()
    assert client.get(f"/api/boards/{board.id}", headers=auth_headers).status_code == 404


def _fill_board(db, board, user, columns, cards_per_column):
    for c in range(columns):
        col = BoardColumn(board_id=board.id, name=f"C{c}", order=(c + 1) * 1024.0)
        db.session.add(col)
        db.session.flush()
        for i in range(cards_per_column):
            db.session.add(Card(column_id=col.id, title=f"Card {i}", order=(i + 1) * 1024.0,
                                created_by=user.id, assignee_id=user.id))
    db.session.commit()


def test_get_board_query_count_does_not_grow_with_cards(app, client, auth_headers, user, db):
    """NFR-2: the board view uses a fixed number of queries, whatever the card count."""
    small = client.post("/api/boards", json={"name": "Small"}, headers=auth_headers).get_json()["data"]
    large = client.post("/api/boards", json={"name": "Large"}, headers=auth_headers).get_json()["data"]
    _fill_board(db, db.session.get(Board, small["id"]), user, columns=1, cards_per_column=1)
    _fill_board(db, db.session.get(Board, large["id"]), user, columns=5, cards_per_column=20)
    db.session.expire_all()

    with count_queries(db) as small_queries:
        assert client.get(f"/api/boards/{small['id']}", headers=auth_headers).status_code == 200
    with count_queries(db) as large_queries:
        res = client.get(f"/api/boards/{large['id']}", headers=auth_headers)
    assert res.status_code == 200
    assert sum(len(c["cards"]) for c in res.get_json()["data"]["columns"]) == 100
    assert len(large_queries) == len(small_queries)
    assert len(large_queries) <= 7  # 6 for the board tree + 1 grouped comment count (design 5.12)


# --- rename ---------------------------------------------------------------------

def test_rename_board_as_admin(client, auth_headers, board):
    res = client.patch(f"/api/boards/{board.id}", json={"name": "Renamed"}, headers=auth_headers)
    assert res.status_code == 200
    assert res.get_json()["data"]["name"] == "Renamed"


def test_rename_board_as_member_returns_403(client, board, add_member):
    member = make_user(name="Member", email="member@example.com")
    add_member(member)
    res = client.patch(f"/api/boards/{board.id}", json={"name": "Nope"}, headers=headers_for(member))
    assert res.status_code == 403


def test_rename_board_as_outsider_returns_403(client, other_user_headers, board):
    res = client.patch(f"/api/boards/{board.id}", json={"name": "Nope"}, headers=other_user_headers)
    assert res.status_code == 403


def test_rename_board_missing_name_returns_400(client, auth_headers, board):
    assert client.patch(f"/api/boards/{board.id}", json={}, headers=auth_headers).status_code == 400


def test_outsider_bad_body_gets_400_before_permission_check(client, other_user_headers, board):
    """Design 5.11 (CHANGELOG C-12): the route validates the body before the service checks access."""
    res = client.patch(f"/api/boards/{board.id}", json={}, headers=other_user_headers)
    assert res.status_code == 400


# --- delete ---------------------------------------------------------------------

def test_delete_board_soft_deletes_columns_and_cards(client, auth_headers, board, column, card, db):
    res = client.delete(f"/api/boards/{board.id}", headers=auth_headers)
    assert res.status_code == 200
    assert res.get_json() == {"data": {"id": board.id, "deleted": True}}

    db.session.expire_all()
    assert db.session.get(Board, board.id).deleted_at is not None
    assert db.session.get(BoardColumn, column.id).deleted_at is not None
    assert db.session.get(Card, card.id).deleted_at is not None
    assert client.get(f"/api/boards/{board.id}", headers=auth_headers).status_code == 404


def test_delete_board_as_member_returns_403(client, board, add_member):
    member = make_user(name="Member", email="member@example.com")
    add_member(member)
    assert client.delete(f"/api/boards/{board.id}", headers=headers_for(member)).status_code == 403
    assert Board.active().filter_by(id=board.id).first() is not None
