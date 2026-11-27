"""Card numbers, board keys, due dates, Urgent, column colours, comment counts (R20)."""
from app.models import Board, BoardColumn, Card, Comment, board_key
from tests.conftest import headers_for, make_user
from tests.test_boards import count_queries


def new_card(client, column, headers, **body):
    return client.post(f"/api/columns/{column.id}/cards", json={"title": "Task", **body}, headers=headers)


# --- R20.1: board key ------------------------------------------------------------

def test_board_key_from_name():
    assert board_key("Website Redesign") == "WEB"
    assert board_key("Mobile App v2") == "MOB"
    assert board_key("UX") == "UXX"
    assert board_key("Q4 Marketing") == "QXX"
    assert board_key("2026 plans") == "PLA"
    assert board_key("!!!") == "BRD"


def test_new_board_gets_key(client, auth_headers):
    data = client.post("/api/boards", json={"name": "Website Redesign"}, headers=auth_headers).get_json()["data"]
    assert data["key"] == "WEB"


def test_admin_can_change_key_and_codes_follow(client, auth_headers, board, column):
    code = new_card(client, column, auth_headers).get_json()["data"]["code"]
    assert code == "LAU-1"
    res = client.patch(f"/api/boards/{board.id}", json={"key": "lch"}, headers=auth_headers)
    assert res.status_code == 200
    assert res.get_json()["data"]["key"] == "LCH"
    cards = client.get(f"/api/boards/{board.id}", headers=auth_headers).get_json()["data"]["columns"][0]["cards"]
    assert cards[0]["code"] == "LCH-1"


def test_invalid_key_returns_400(client, auth_headers, board):
    for bad in ("A", "ABCDEF", "AB1", "A-B"):
        assert client.patch(f"/api/boards/{board.id}", json={"key": bad}, headers=auth_headers).status_code == 400, bad


def test_user_role_cannot_change_key(client, board, add_member):
    member = make_user(name="Uma", email="uma@example.com")
    add_member(member)
    assert client.patch(f"/api/boards/{board.id}", json={"key": "NEW"}, headers=headers_for(member)).status_code == 403


# --- R20.2: card numbers (DB-14) ---------------------------------------------------

def test_cards_numbered_per_board_and_never_reused(client, auth_headers, board, column):
    first = new_card(client, column, auth_headers).get_json()["data"]
    second = new_card(client, column, auth_headers).get_json()["data"]
    assert (first["number"], first["code"]) == (1, "LAU-1")
    assert (second["number"], second["code"]) == (2, "LAU-2")

    client.delete(f"/api/cards/{second['id']}", headers=auth_headers)
    third = new_card(client, column, auth_headers).get_json()["data"]
    assert third["number"] == 3  # 2 is not reused after a delete


def test_numbers_are_independent_per_board(client, auth_headers, column):
    other = client.post("/api/boards", json={"name": "Mobile App"}, headers=auth_headers).get_json()["data"]
    other_col = client.post(f"/api/boards/{other['id']}/columns", json={"name": "To Do"}, headers=auth_headers).get_json()["data"]
    new_card(client, column, auth_headers)
    res = client.post(f"/api/columns/{other_col['id']}/cards", json={"title": "x"}, headers=auth_headers)
    assert res.get_json()["data"]["code"] == "MOB-1"


def test_batch_insert_gets_distinct_numbers(board, column, user, db):
    cards = [Card(column_id=column.id, title=f"t{i}", order=float(i + 1), created_by=user.id) for i in range(10)]
    db.session.add_all(cards)
    db.session.commit()  # one flush
    assert sorted(c.number for c in cards) == list(range(1, 11))
    db.session.expire_all()
    assert db.session.get(Board, board.id).card_seq == 10


def test_moving_a_card_keeps_its_number(client, auth_headers, board, column, db):
    card = new_card(client, column, auth_headers).get_json()["data"]
    done = BoardColumn(board_id=board.id, name="Done", order=2048.0)
    db.session.add(done)
    db.session.commit()
    moved = client.patch(f"/api/cards/{card['id']}/position", json={"column_id": done.id, "order": 1024.0},
                         headers=auth_headers).get_json()["data"]["card"]
    assert moved["code"] == card["code"]


# --- R20.3: priority ---------------------------------------------------------------

def test_urgent_priority_accepted(client, auth_headers, column, card):
    assert new_card(client, column, auth_headers, priority="urgent").get_json()["data"]["priority"] == "urgent"
    res = client.patch(f"/api/cards/{card.id}", json={"priority": "urgent"}, headers=auth_headers)
    assert res.get_json()["data"]["priority"] == "urgent"
    assert new_card(client, column, auth_headers, priority="critical").status_code == 400


# --- R20.4: due date ---------------------------------------------------------------

def test_due_date_set_changed_and_cleared(client, auth_headers, column):
    card = new_card(client, column, auth_headers, due_date="2026-12-08").get_json()["data"]
    assert card["due_date"] == "2026-12-08"
    changed = client.patch(f"/api/cards/{card['id']}", json={"due_date": "2026-12-24"}, headers=auth_headers)
    assert changed.get_json()["data"]["due_date"] == "2026-12-24"
    cleared = client.patch(f"/api/cards/{card['id']}", json={"due_date": None}, headers=auth_headers)
    assert cleared.get_json()["data"]["due_date"] is None


def test_due_date_defaults_to_none(client, auth_headers, column):
    assert new_card(client, column, auth_headers).get_json()["data"]["due_date"] is None


def test_invalid_due_date_returns_400(client, auth_headers, column):
    for bad in ("2026-13-01", "2026-02-30", "next week", "08/12/2026", 20261208):
        res = new_card(client, column, auth_headers, due_date=bad)
        assert res.status_code == 400, bad
        assert "due_date" in res.get_json()["details"]


# --- R20.5: comment count -----------------------------------------------------------

def test_board_view_includes_comment_count(client, auth_headers, board, card, user, db):
    db.session.add_all([Comment(card_id=card.id, user_id=user.id, content=f"c{i}") for i in range(3)])
    gone = Comment(card_id=card.id, user_id=user.id, content="gone")
    gone.soft_delete()
    db.session.add(gone)
    db.session.commit()
    cards = client.get(f"/api/boards/{board.id}", headers=auth_headers).get_json()["data"]["columns"][0]["cards"]
    assert cards[0]["comment_count"] == 3  # the deleted comment is not counted


def test_my_tasks_includes_code_and_comment_count_without_extra_queries(client, auth_headers, column, user, db):
    for i in range(5):
        c = Card(column_id=column.id, title=f"t{i}", order=float(i + 1), created_by=user.id, assignee_id=user.id)
        db.session.add(c)
        db.session.flush()
        db.session.add(Comment(card_id=c.id, user_id=user.id, content="x"))
    db.session.commit()
    db.session.expire_all()

    with count_queries(db) as queries:
        data = client.get("/api/cards?assignee=me", headers=auth_headers).get_json()["data"]
    assert [d["code"] for d in data] == [f"LAU-{i}" for i in range(1, 6)]
    assert all(d["comment_count"] == 1 for d in data)
    # 1 query for cards joined to columns and boards, 1 for assignees, 1 for comment counts
    assert len(queries) <= 3


# --- R20.7: column colours ------------------------------------------------------------

def test_columns_take_colours_in_order(client, auth_headers):
    board = client.post("/api/boards", json={"name": "Colours"}, headers=auth_headers).get_json()["data"]
    colors = [client.post(f"/api/boards/{board['id']}/columns", json={"name": f"C{i}"}, headers=auth_headers)
              .get_json()["data"]["color"] for i in range(7)]
    assert colors == ["gray", "pink", "green", "peach", "blue", "violet", "gray"]


def test_admin_can_recolour_column(client, auth_headers, column):
    res = client.patch(f"/api/columns/{column.id}", json={"color": "peach"}, headers=auth_headers)
    assert res.status_code == 200
    assert res.get_json()["data"]["color"] == "peach"
    assert client.patch(f"/api/columns/{column.id}", json={"color": "black"}, headers=auth_headers).status_code == 400


def test_board_view_includes_column_colour(client, auth_headers, board, column):
    data = client.get(f"/api/boards/{board.id}", headers=auth_headers).get_json()["data"]
    assert data["columns"][0]["color"] == "gray"
    assert data["key"] == "LAU"
