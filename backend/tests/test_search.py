"""Global search: R30.1, R30.2."""
from app.models import Board, BoardColumn, BoardMember, Card, ROLE_ADMIN


def search(client, headers, q):
    return client.get("/api/search", query_string={"q": q}, headers=headers)


def test_matches_boards_and_cards_case_insensitive(client, auth_headers, board, column, user, db):
    db.session.add_all([
        Card(column_id=column.id, title="Launch checklist", order=1024.0, created_by=user.id),
        Card(column_id=column.id, title="Press kit", order=2048.0, created_by=user.id),
    ])
    db.session.commit()
    data = search(client, auth_headers, "LAUNCH").get_json()["data"]
    assert [b["name"] for b in data["boards"]] == ["Launch"]
    assert data["boards"][0]["key"] == "LAU"
    assert [c["title"] for c in data["cards"]] == ["Launch checklist"]
    hit = data["cards"][0]
    assert (hit["board_name"], hit["column_name"], hit["code"]) == ("Launch", "To Do", "LAU-1")


def test_matches_card_code_exactly(client, auth_headers, column, user, db):
    for i in range(12):
        db.session.add(Card(column_id=column.id, title=f"Task {i}", order=float(i + 1), created_by=user.id))
    db.session.commit()
    data = search(client, auth_headers, "lau-12").get_json()["data"]
    assert [c["code"] for c in data["cards"]] == ["LAU-12"]


def test_wildcards_are_literal(client, auth_headers, column, user, db):
    db.session.add_all([
        Card(column_id=column.id, title="100% done", order=1.0, created_by=user.id),
        Card(column_id=column.id, title="1000 done", order=2.0, created_by=user.id),
        Card(column_id=column.id, title="snake_case", order=3.0, created_by=user.id),
        Card(column_id=column.id, title="snakeXcase", order=4.0, created_by=user.id),
    ])
    db.session.commit()
    assert [c["title"] for c in search(client, auth_headers, "0%").get_json()["data"]["cards"]] == ["100% done"]
    assert [c["title"] for c in search(client, auth_headers, "e_c").get_json()["data"]["cards"]] == ["snake_case"]


def test_only_my_active_boards_and_cards(client, auth_headers, other_user, column, user, db):
    theirs = Board(name="Launch secret", owner_id=other_user.id)
    db.session.add(theirs)
    db.session.flush()
    db.session.add(BoardMember(board_id=theirs.id, user_id=other_user.id, role=ROLE_ADMIN))
    their_col = BoardColumn(board_id=theirs.id, name="X", order=1.0)
    db.session.add(their_col)
    db.session.flush()
    db.session.add(Card(column_id=their_col.id, title="Launch plan", order=1.0, created_by=other_user.id))
    gone = Card(column_id=column.id, title="Launch old", order=5.0, created_by=user.id)
    gone.soft_delete()
    db.session.add(gone)
    db.session.commit()
    data = search(client, auth_headers, "launch").get_json()["data"]
    assert [b["name"] for b in data["boards"]] == ["Launch"]
    assert data["cards"] == []


def test_at_most_20_results(client, auth_headers, column, user, db):
    db.session.add_all([Card(column_id=column.id, title=f"Launch {i}", order=float(i + 1), created_by=user.id) for i in range(30)])
    db.session.commit()
    data = search(client, auth_headers, "launch").get_json()["data"]
    assert len(data["boards"]) + len(data["cards"]) == 20


def test_validation(client, auth_headers):
    assert client.get("/api/search", headers=auth_headers).status_code == 400
    for bad in ("a", " a ", "x" * 101):
        assert search(client, auth_headers, bad).status_code == 400, bad
    assert client.get("/api/search?q=ab&x=1", headers=auth_headers).status_code == 400
    assert client.get("/api/search?q=launch").status_code == 401
