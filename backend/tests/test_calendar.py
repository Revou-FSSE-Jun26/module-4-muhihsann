"""Calendar query: R24.1, R24.2."""
from datetime import date

from app.models import Board, BoardColumn, BoardMember, Card, ROLE_ADMIN


def cal(client, headers, query):
    return client.get(f"/api/calendar?{query}", headers=headers)


def _card(db, column, user, title, due, **kw):
    c = Card(column_id=column.id, title=title, order=1024.0 + Card.query.count(), created_by=user.id, due_date=due, **kw)
    db.session.add(c)
    db.session.commit()
    return c


def test_returns_cards_due_in_range_sorted(client, auth_headers, board, column, user, db):
    _card(db, column, user, "Later", date(2026, 11, 20))
    _card(db, column, user, "Sooner", date(2026, 11, 3))
    _card(db, column, user, "Outside", date(2026, 12, 2))
    _card(db, column, user, "No date", None)
    gone = _card(db, column, user, "Deleted", date(2026, 11, 10))
    gone.soft_delete()
    db.session.commit()

    res = cal(client, auth_headers, "from=2026-11-01&to=2026-11-30")
    assert res.status_code == 200
    data = res.get_json()["data"]
    assert [c["title"] for c in data] == ["Sooner", "Later"]
    assert data[0]["due_date"] == "2026-11-03"
    assert (data[0]["board_name"], data[0]["column_name"], data[0]["column_color"]) == ("Launch", "To Do", "gray")
    assert data[0]["code"].startswith("LAU-")


def test_range_is_inclusive(client, auth_headers, column, user, db):
    _card(db, column, user, "First day", date(2026, 11, 1))
    _card(db, column, user, "Last day", date(2026, 11, 30))
    assert len(cal(client, auth_headers, "from=2026-11-01&to=2026-11-30").get_json()["data"]) == 2


def test_board_filter(client, auth_headers, board, column, user, db):
    other = Board(name="Other", owner_id=user.id)
    db.session.add(other)
    db.session.flush()
    db.session.add(BoardMember(board_id=other.id, user_id=user.id, role=ROLE_ADMIN))
    other_col = BoardColumn(board_id=other.id, name="X", order=1024.0)
    db.session.add(other_col)
    db.session.commit()
    _card(db, column, user, "Here", date(2026, 11, 5))
    _card(db, other_col, user, "There", date(2026, 11, 5))

    assert len(cal(client, auth_headers, "from=2026-11-01&to=2026-11-30").get_json()["data"]) == 2
    only = cal(client, auth_headers, f"from=2026-11-01&to=2026-11-30&board_id={board.id}").get_json()["data"]
    assert [c["title"] for c in only] == ["Here"]


def test_only_my_boards(client, other_user_headers, column, user, db):
    _card(db, column, user, "Private", date(2026, 11, 5))
    assert cal(client, other_user_headers, "from=2026-11-01&to=2026-11-30").get_json()["data"] == []


def test_validation(client, auth_headers):
    for bad in ("", "from=2026-11-01", "to=2026-11-30", "from=2026-13-01&to=2026-11-30",
                "from=2026-11-30&to=2026-11-01", "from=2026-01-01&to=2026-03-15", "from=2026-11-01&to=2026-11-30&x=1",
                "from=2026-11-01&to=2026-11-30&board_id=nope"):
        assert cal(client, auth_headers, bad).status_code == 400, bad
    assert cal(client, auth_headers, "from=2026-01-01&to=2026-03-04").status_code == 200  # exactly 62 days


def test_board_filter_access(client, other_user_headers, auth_headers, board):
    assert cal(client, other_user_headers, f"from=2026-11-01&to=2026-11-30&board_id={board.id}").status_code == 403
    unknown = "00000000-0000-0000-0000-000000000000"
    assert cal(client, auth_headers, f"from=2026-11-01&to=2026-11-30&board_id={unknown}").status_code == 404
    assert client.get("/api/calendar?from=2026-11-01&to=2026-11-30").status_code == 401
