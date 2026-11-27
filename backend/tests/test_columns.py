"""Columns blueprint: R6.1-R6.5."""
from app.models import BoardColumn, Card
from app.utils.ordering import STEP
from tests.conftest import headers_for, make_user


def create(client, board, headers, name="To Do"):
    return client.post(f"/api/boards/{board.id}/columns", json={"name": name}, headers=headers)


def reorder(client, board, headers, items):
    return client.patch(f"/api/boards/{board.id}/columns/reorder", json={"columns": items}, headers=headers)


# --- create ---------------------------------------------------------------------

def test_first_column_gets_1024_then_appends(client, auth_headers, board):
    first = create(client, board, auth_headers, "To Do")
    second = create(client, board, auth_headers, "Done")
    assert first.status_code == 201
    assert first.get_json()["data"]["order"] == STEP
    assert second.get_json()["data"]["order"] == 2 * STEP
    assert first.get_json()["data"]["board_id"] == board.id


def test_create_column_ignores_deleted_columns_for_order(client, auth_headers, board, db):
    gone = BoardColumn(board_id=board.id, name="Gone", order=99999.0)
    gone.soft_delete()
    db.session.add(gone)
    db.session.commit()
    assert create(client, board, auth_headers).get_json()["data"]["order"] == STEP


def test_create_column_as_user_role_returns_403(client, board, add_member):
    """R19.4: columns are Admin-only. More role cases are in test_roles.py."""
    member = make_user(name="Member", email="member@example.com")
    add_member(member)
    assert create(client, board, headers_for(member)).status_code == 403


def test_create_column_blank_name_returns_400(client, auth_headers, board):
    res = create(client, board, auth_headers, "   ")
    assert res.status_code == 400
    assert "name" in res.get_json()["details"]


def test_create_column_outsider_returns_403(client, other_user_headers, board):
    assert create(client, board, other_user_headers).status_code == 403


def test_create_column_unknown_board_returns_404(client, auth_headers):
    res = client.post("/api/boards/00000000-0000-0000-0000-000000000000/columns",
                      json={"name": "X"}, headers=auth_headers)
    assert res.status_code == 404


def test_create_column_requires_token(client, board):
    assert client.post(f"/api/boards/{board.id}/columns", json={"name": "X"}).status_code == 401


# --- rename ---------------------------------------------------------------------

def test_rename_column(client, auth_headers, column):
    res = client.patch(f"/api/columns/{column.id}", json={"name": " Doing "}, headers=auth_headers)
    assert res.status_code == 200
    assert res.get_json()["data"]["name"] == "Doing"


def test_rename_column_outsider_returns_403(client, other_user_headers, column):
    res = client.patch(f"/api/columns/{column.id}", json={"name": "X"}, headers=other_user_headers)
    assert res.status_code == 403


def test_rename_deleted_column_returns_404(client, auth_headers, column, db):
    column.soft_delete()
    db.session.commit()
    res = client.patch(f"/api/columns/{column.id}", json={"name": "X"}, headers=auth_headers)
    assert res.status_code == 404


def test_rename_column_rejects_order_field(client, auth_headers, column):
    res = client.patch(f"/api/columns/{column.id}", json={"name": "X", "order": 5}, headers=auth_headers)
    assert res.status_code == 400


# --- delete ---------------------------------------------------------------------

def test_delete_column_soft_deletes_its_cards(client, auth_headers, board, column, card, db):
    res = client.delete(f"/api/columns/{column.id}", headers=auth_headers)
    assert res.status_code == 200
    assert res.get_json() == {"data": {"id": column.id, "deleted": True}}

    db.session.expire_all()
    assert db.session.get(BoardColumn, column.id).deleted_at is not None
    assert db.session.get(Card, card.id).deleted_at is not None
    assert client.get(f"/api/boards/{board.id}", headers=auth_headers).get_json()["data"]["columns"] == []


def test_delete_column_outsider_returns_403(client, other_user_headers, column):
    assert client.delete(f"/api/columns/{column.id}", headers=other_user_headers).status_code == 403


# --- reorder --------------------------------------------------------------------

def _three_columns(client, board, headers):
    return [create(client, board, headers, n).get_json()["data"] for n in ("A", "B", "C")]


def test_reorder_moves_column_and_returns_sorted(client, auth_headers, board):
    a, b, c = _three_columns(client, board, auth_headers)
    # Move C between A (1024) and B (2048): midpoint 1536.
    res = reorder(client, board, auth_headers, [{"id": c["id"], "order": 1536.0}])
    assert res.status_code == 200
    data = res.get_json()["data"]
    assert [col["name"] for col in data] == ["A", "C", "B"]
    assert [col["order"] for col in data] == [1024.0, 1536.0, 2048.0]


def test_reorder_persists(client, auth_headers, board):
    a, b, c = _three_columns(client, board, auth_headers)
    reorder(client, board, auth_headers, [{"id": a["id"], "order": 4096.0}])
    names = [col["name"] for col in client.get(f"/api/boards/{board.id}", headers=auth_headers).get_json()["data"]["columns"]]
    assert names == ["B", "C", "A"]


def test_reorder_rebalances_when_gap_collapses(client, auth_headers, board):
    a, b, c = _three_columns(client, board, auth_headers)
    res = reorder(client, board, auth_headers, [{"id": c["id"], "order": 1024.0000000001}])
    data = res.get_json()["data"]
    assert [col["name"] for col in data] == ["A", "C", "B"]
    assert [col["order"] for col in data] == [STEP, 2 * STEP, 3 * STEP]


def test_reorder_column_from_other_board_returns_400_and_saves_nothing(client, auth_headers, board, user, db):
    a, = [create(client, board, auth_headers, "A").get_json()["data"]]
    other = client.post("/api/boards", json={"name": "Other"}, headers=auth_headers).get_json()["data"]
    foreign = client.post(f"/api/boards/{other['id']}/columns", json={"name": "F"}, headers=auth_headers).get_json()["data"]

    res = reorder(client, board, auth_headers, [{"id": a["id"], "order": 5000.0}, {"id": foreign["id"], "order": 1.0}])
    assert res.status_code == 400
    db.session.expire_all()
    assert db.session.get(BoardColumn, a["id"]).order == STEP


def test_reorder_zero_or_negative_order_returns_400(client, auth_headers, board):
    a, = [create(client, board, auth_headers, "A").get_json()["data"]]
    assert reorder(client, board, auth_headers, [{"id": a["id"], "order": 0}]).status_code == 400
    assert reorder(client, board, auth_headers, [{"id": a["id"], "order": -5}]).status_code == 400


def test_reorder_non_uuid_id_returns_400(client, auth_headers, board):
    assert reorder(client, board, auth_headers, [{"id": "not-a-uuid", "order": 10}]).status_code == 400


def test_reorder_empty_or_duplicate_list_returns_400(client, auth_headers, board):
    a, = [create(client, board, auth_headers, "A").get_json()["data"]]
    assert reorder(client, board, auth_headers, []).status_code == 400
    dup = [{"id": a["id"], "order": 10}, {"id": a["id"], "order": 20}]
    assert reorder(client, board, auth_headers, dup).status_code == 400


def test_reorder_outsider_returns_403(client, auth_headers, other_user_headers, board):
    a, = [create(client, board, auth_headers, "A").get_json()["data"]]
    assert reorder(client, board, other_user_headers, [{"id": a["id"], "order": 10}]).status_code == 403
