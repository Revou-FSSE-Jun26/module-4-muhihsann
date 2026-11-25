"""Analytics blueprint: R11.1-R11.5."""
from datetime import datetime, timedelta, timezone

from app.blueprints.analytics.service import week_start
from app.models import ROLE_ADMIN, BoardColumn, BoardMember, Card, Comment, utcnow
from tests.conftest import headers_for, make_user
from tests.test_boards import count_queries


def analytics(client, board, headers):
    return client.get(f"/api/boards/{board.id}/analytics", headers=headers)


def add_card(db, column, creator, title="Card", assignee=None, completed_at=None, deleted=False):
    card = Card(column_id=column.id, title=title, order=1024.0 + Card.query.count(),
                created_by=creator.id, assignee_id=assignee.id if assignee else None,
                completed_at=completed_at)
    if deleted:
        card.soft_delete()
    db.session.add(card)
    db.session.commit()
    return card


def add_comment(db, card, author, deleted=False):
    comment = Comment(card_id=card.id, user_id=author.id, content="note")
    if deleted:
        comment.soft_delete()
    db.session.add(comment)
    db.session.commit()
    return comment


# --- week_start (R11.2) ---------------------------------------------------------

def test_week_start_is_monday_midnight_utc():
    utc = timezone.utc
    assert week_start(datetime(2026, 11, 11, 15, 30, tzinfo=utc)) == datetime(2026, 11, 9, tzinfo=utc)  # Wednesday
    assert week_start(datetime(2026, 11, 9, 0, 0, tzinfo=utc)) == datetime(2026, 11, 9, tzinfo=utc)     # Monday 00:00
    assert week_start(datetime(2026, 11, 15, 23, 59, tzinfo=utc)) == datetime(2026, 11, 9, tzinfo=utc)  # Sunday night
    assert week_start(datetime(2026, 11, 16, 0, 1, tzinfo=utc)) == datetime(2026, 11, 16, tzinfo=utc)   # next Monday


# --- cards per column (R11.1) ---------------------------------------------------

def test_cards_per_column_includes_empty_columns_in_order(client, auth_headers, board, column, user, db):
    done = BoardColumn(board_id=board.id, name="Done", order=2048.0)
    db.session.add(done)
    db.session.commit()
    add_card(db, column, user)
    add_card(db, column, user)

    data = analytics(client, board, auth_headers).get_json()["data"]
    assert data["cards_per_column"] == [
        {"column_id": column.id, "column_name": "To Do", "card_count": 2},
        {"column_id": done.id, "column_name": "Done", "card_count": 0},
    ]


def test_cards_per_column_ignores_deleted_cards_and_columns(client, auth_headers, board, column, user, db):
    add_card(db, column, user)
    add_card(db, column, user, deleted=True)
    gone = BoardColumn(board_id=board.id, name="Gone", order=2048.0)
    gone.soft_delete()
    db.session.add(gone)
    db.session.commit()

    data = analytics(client, board, auth_headers).get_json()["data"]
    assert [(c["column_name"], c["card_count"]) for c in data["cards_per_column"]] == [("To Do", 1)]


# --- completed this week (R11.2) ------------------------------------------------

def test_completed_this_week_counts_only_this_week(client, auth_headers, board, column, user, db):
    now = utcnow()
    add_card(db, column, user, completed_at=now)                        # this week
    add_card(db, column, user, completed_at=now - timedelta(days=8))    # always last week or earlier
    add_card(db, column, user)                                          # not completed
    add_card(db, column, user, completed_at=now, deleted=True)          # deleted

    data = analytics(client, board, auth_headers).get_json()["data"]
    assert data["completed_this_week"] == 1
    assert data["week_start"].startswith(week_start(now).strftime("%Y-%m-%dT00:00:00"))


def test_completed_this_week_ignores_other_boards(client, auth_headers, board, column, user, db):
    other = client.post("/api/boards", json={"name": "Other"}, headers=auth_headers).get_json()["data"]
    other_col = BoardColumn(board_id=other["id"], name="X", order=1024.0)
    db.session.add(other_col)
    db.session.commit()
    add_card(db, other_col, user, completed_at=utcnow())

    assert analytics(client, board, auth_headers).get_json()["data"]["completed_this_week"] == 0


def test_completing_through_the_api_shows_up(client, auth_headers, board, column, card):
    client.patch(f"/api/cards/{card.id}", json={"is_completed": True}, headers=auth_headers)
    assert analytics(client, board, auth_headers).get_json()["data"]["completed_this_week"] == 1


# --- member activity (R11.3) ----------------------------------------------------

def test_member_activity_counts(client, auth_headers, board, column, user, add_member, db):
    bea = make_user(name="Bea", email="bea@example.com")
    cal = make_user(name="Cal", email="cal@example.com")
    add_member(bea)
    add_member(cal)

    c1 = add_card(db, column, user, assignee=bea)
    c2 = add_card(db, column, user, assignee=bea)
    c3 = add_card(db, column, bea, assignee=user)
    add_comment(db, c1, bea)
    add_comment(db, c2, bea)
    add_comment(db, c3, user)

    data = analytics(client, board, auth_headers).get_json()["data"]
    assert data["member_activity"] == [
        {"user_id": bea.id, "name": "Bea", "cards_created": 1, "cards_assigned": 2, "comments": 2},
        {"user_id": cal.id, "name": "Cal", "cards_created": 0, "cards_assigned": 0, "comments": 0},
        {"user_id": user.id, "name": "Ihsan", "cards_created": 2, "cards_assigned": 1, "comments": 1},
    ]


def test_member_activity_ignores_deleted_rows_and_other_boards(client, auth_headers, board, column, user, db):
    kept = add_card(db, column, user)
    add_comment(db, kept, user)
    add_comment(db, kept, user, deleted=True)
    gone_card = add_card(db, column, user, deleted=True)
    add_comment(db, gone_card, user)  # comment on a deleted card

    other = client.post("/api/boards", json={"name": "Other"}, headers=auth_headers).get_json()["data"]
    other_col = BoardColumn(board_id=other["id"], name="X", order=1024.0)
    db.session.add(other_col)
    db.session.commit()
    elsewhere = add_card(db, other_col, user, assignee=user)
    add_comment(db, elsewhere, user)

    me, = analytics(client, board, auth_headers).get_json()["data"]["member_activity"]
    assert (me["cards_created"], me["cards_assigned"], me["comments"]) == (1, 0, 1)


def test_removed_member_is_not_listed(client, auth_headers, board, add_member, other_user, db):
    add_member(other_user)
    BoardMember.active().filter_by(board_id=board.id, user_id=other_user.id).one().soft_delete()
    db.session.commit()
    names = [m["name"] for m in analytics(client, board, auth_headers).get_json()["data"]["member_activity"]]
    assert names == ["Ihsan"]


# --- DB-11: counted by the database, not by Python ------------------------------

def test_query_count_does_not_grow_with_board_size(client, auth_headers, board, column, user, add_member, db):
    # Build the URL first: reading board.id after expire_all() would reload the board and
    # add a query that comes from the test, not from the route.
    url = f"/api/boards/{board.id}/analytics"
    with count_queries(db) as small:
        client.get(url, headers=auth_headers)

    for i in range(10):
        member = make_user(name=f"M{i}", email=f"m{i}@example.com")
        add_member(member)
        col = BoardColumn(board_id=board.id, name=f"C{i}", order=2048.0 + i)
        db.session.add(col)
        db.session.commit()
        for _ in range(5):
            add_comment(db, add_card(db, col, member, assignee=user, completed_at=utcnow()), member)
    db.session.expire_all()

    with count_queries(db) as large:
        res = client.get(url, headers=auth_headers)
    assert res.get_json()["data"]["completed_this_week"] == 50
    assert len(large) == len(small) == 5  # 2 permission checks + 3 analytics queries


# --- access (R11.5) -------------------------------------------------------------

def test_plain_member_gets_403(client, board, add_member, other_user):
    add_member(other_user)
    res = analytics(client, board, headers_for(other_user))
    assert res.status_code == 403
    assert "error" in res.get_json()


def test_second_admin_can_view(client, board, add_member, other_user):
    add_member(other_user, role=ROLE_ADMIN)
    assert analytics(client, board, headers_for(other_user)).status_code == 200


def test_outsider_gets_403(client, board, other_user_headers):
    assert analytics(client, board, other_user_headers).status_code == 403


def test_unknown_or_deleted_board_gets_404(client, auth_headers, board, db):
    assert client.get("/api/boards/00000000-0000-0000-0000-000000000000/analytics",
                      headers=auth_headers).status_code == 404
    board.soft_delete()
    db.session.commit()
    assert analytics(client, board, auth_headers).status_code == 404


def test_requires_token(client, board):
    assert client.get(f"/api/boards/{board.id}/analytics").status_code == 401
