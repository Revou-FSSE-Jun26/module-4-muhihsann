"""Dashboard statistics: R22.1, R22.2."""
from datetime import timedelta

from app.models import ROLE_ADMIN, Board, BoardColumn, BoardMember, Card, TimeEntry, utcnow
from tests.conftest import make_user
from tests.test_boards import count_queries


def stats(client, headers):
    return client.get("/api/users/me/stats", headers=headers)


def test_empty_user(client, auth_headers):
    assert stats(client, auth_headers).get_json()["data"] == {
        "active_users": 0, "active_projects": 0, "total_tasks": 0, "pending_tasks": 0, "time_tracked_week_minutes": 0}


def test_counts(client, auth_headers, board, column, card, user, add_member, db):
    add_member(make_user(name="Bea", email="bea@example.com"))
    add_member(make_user(name="Cal", email="cal@example.com"))
    done = Card(column_id=column.id, title="Done", order=2048.0, created_by=user.id, completed_at=utcnow())
    gone = Card(column_id=column.id, title="Gone", order=3072.0, created_by=user.id)
    gone.soft_delete()
    db.session.add_all([done, gone])
    now = utcnow()
    db.session.add_all([
        TimeEntry(card_id=card.id, user_id=user.id, minutes=90, logged_at=now),
        TimeEntry(card_id=card.id, user_id=user.id, minutes=40, logged_at=now - timedelta(days=8)),
    ])
    db.session.commit()

    assert stats(client, auth_headers).get_json()["data"] == {
        "active_users": 3, "active_projects": 1, "total_tasks": 2, "pending_tasks": 1, "time_tracked_week_minutes": 90}


def test_deleted_boards_and_columns_and_other_boards_are_excluded(client, auth_headers, board, column, card, user,
                                                                  other_user, db):
    theirs = Board(name="Theirs", owner_id=other_user.id)
    gone = Board(name="Gone", owner_id=user.id)
    db.session.add_all([theirs, gone])
    db.session.flush()
    db.session.add_all([BoardMember(board_id=theirs.id, user_id=other_user.id, role=ROLE_ADMIN),
                        BoardMember(board_id=gone.id, user_id=user.id, role=ROLE_ADMIN)])
    gone_col = BoardColumn(board_id=gone.id, name="X", order=1024.0)
    db.session.add(gone_col)
    db.session.flush()
    db.session.add(Card(column_id=gone_col.id, title="hidden", order=1024.0, created_by=user.id))
    gone.soft_delete()
    db.session.commit()

    data = stats(client, auth_headers).get_json()["data"]
    assert (data["active_projects"], data["active_users"], data["total_tasks"]) == (1, 1, 1)


def test_fixed_query_count(client, auth_headers, column, user, db):
    db.session.expire_all()
    with count_queries(db) as few:
        stats(client, auth_headers)
    db.session.add_all([Card(column_id=column.id, title=f"c{i}", order=float(i + 1), created_by=user.id) for i in range(30)])
    db.session.commit()
    db.session.expire_all()
    with count_queries(db) as many:
        stats(client, auth_headers)
    assert len(few) == len(many) == 3


def test_requires_token(client):
    assert client.get("/api/users/me/stats").status_code == 401
