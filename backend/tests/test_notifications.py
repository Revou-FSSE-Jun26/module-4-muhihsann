"""Notifications blueprint: R10.1-R10.4."""
from datetime import timedelta

from app.models import BOARD_MEMBER_ADDED, CARD_ASSIGNED, CARD_COMMENTED, Notification, utcnow
from tests.conftest import headers_for
from tests.test_boards import count_queries


def make_notes(db, user, count, read=0):
    """Create `count` notifications for `user`, one minute apart, newest last.

    The oldest `read` of them are marked as read. Returns them oldest first.
    """
    start = utcnow() - timedelta(hours=1)
    notes = [
        Notification(user_id=user.id, type=CARD_ASSIGNED, message=f"note {i}",
                     created_at=start + timedelta(minutes=i), is_read=i < read)
        for i in range(count)
    ]
    db.session.add_all(notes)
    db.session.commit()
    return notes


# --- list -----------------------------------------------------------------------

def test_list_defaults_to_page_1_of_20_newest_first(client, auth_headers, user, db):
    make_notes(db, user, 25)
    res = client.get("/api/notifications", headers=auth_headers)
    assert res.status_code == 200
    data = res.get_json()["data"]
    assert (data["page"], data["per_page"], data["total"], data["unread_count"]) == (1, 20, 25, 25)
    assert len(data["items"]) == 20
    assert data["items"][0]["message"] == "note 24"
    assert data["items"][-1]["message"] == "note 5"
    assert set(data["items"][0]) == {"id", "type", "message", "board_id", "card_id", "is_read", "created_at"}


def test_list_second_page(client, auth_headers, user, db):
    make_notes(db, user, 25)
    data = client.get("/api/notifications?page=2&per_page=20", headers=auth_headers).get_json()["data"]
    assert [n["message"] for n in data["items"]] == [f"note {i}" for i in range(4, -1, -1)]
    assert data["page"] == 2


def test_unread_count_covers_all_pages(client, auth_headers, user, db):
    """BE-11: the bell must show every unread notification, not just those on page 1."""
    make_notes(db, user, 30, read=10)
    data = client.get("/api/notifications?per_page=5", headers=auth_headers).get_json()["data"]
    assert len(data["items"]) == 5
    assert data["total"] == 30
    assert data["unread_count"] == 20


def test_page_past_the_end_is_empty(client, auth_headers, user, db):
    make_notes(db, user, 3)
    data = client.get("/api/notifications?page=9", headers=auth_headers).get_json()["data"]
    assert data["items"] == []
    assert data["total"] == 3


def test_list_empty(client, auth_headers):
    data = client.get("/api/notifications", headers=auth_headers).get_json()["data"]
    assert data == {"items": [], "page": 1, "per_page": 20, "total": 0, "unread_count": 0}


def test_list_only_shows_my_notifications(client, auth_headers, user, other_user, db):
    make_notes(db, user, 2)
    make_notes(db, other_user, 3)
    data = client.get("/api/notifications", headers=auth_headers).get_json()["data"]
    assert data["total"] == 2


def test_list_hides_soft_deleted(client, auth_headers, user, db):
    notes = make_notes(db, user, 2)
    notes[0].soft_delete()
    db.session.commit()
    data = client.get("/api/notifications", headers=auth_headers).get_json()["data"]
    assert (data["total"], data["unread_count"]) == (1, 1)


def test_list_query_validation(client, auth_headers):
    for query in ("page=0", "page=-1", "per_page=0", "per_page=101", "page=abc", "per_page=1.5", "sort=old"):
        res = client.get(f"/api/notifications?{query}", headers=auth_headers)
        assert res.status_code == 400, query
        assert "error" in res.get_json()


def test_per_page_100_is_allowed(client, auth_headers):
    assert client.get("/api/notifications?per_page=100", headers=auth_headers).status_code == 200


def test_list_requires_token(client):
    assert client.get("/api/notifications").status_code == 401


def test_polling_uses_two_queries_whatever_the_count(client, auth_headers, user, db):
    """The frontend polls every 30 s: one aggregate query for the counts, one for the page."""
    make_notes(db, user, 3)
    with count_queries(db) as few:
        client.get("/api/notifications", headers=auth_headers)
    make_notes(db, user, 200, read=50)
    with count_queries(db) as many:
        client.get("/api/notifications", headers=auth_headers)
    assert len(few) == len(many) == 2


# --- mark read ------------------------------------------------------------------

def test_mark_read_lowers_unread_count(client, auth_headers, user, db):
    notes = make_notes(db, user, 2)
    res = client.patch(f"/api/notifications/{notes[1].id}/read", headers=auth_headers)
    assert res.status_code == 200
    assert res.get_json()["data"]["is_read"] is True
    assert client.get("/api/notifications", headers=auth_headers).get_json()["data"]["unread_count"] == 1


def test_mark_read_twice_is_harmless(client, auth_headers, user, db):
    note, = make_notes(db, user, 1)
    client.patch(f"/api/notifications/{note.id}/read", headers=auth_headers)
    res = client.patch(f"/api/notifications/{note.id}/read", headers=auth_headers)
    assert res.status_code == 200
    assert res.get_json()["data"]["is_read"] is True


def test_mark_someone_elses_notification_returns_403(client, other_user_headers, user, db):
    note, = make_notes(db, user, 1)
    res = client.patch(f"/api/notifications/{note.id}/read", headers=other_user_headers)
    assert res.status_code == 403
    db.session.expire_all()
    assert db.session.get(Notification, note.id).is_read is False


def test_mark_unknown_or_deleted_notification_returns_404(client, auth_headers, user, db):
    assert client.patch("/api/notifications/00000000-0000-0000-0000-000000000000/read",
                        headers=auth_headers).status_code == 404
    note, = make_notes(db, user, 1)
    note.soft_delete()
    db.session.commit()
    assert client.patch(f"/api/notifications/{note.id}/read", headers=auth_headers).status_code == 404


def test_mark_read_requires_token(client, user, db):
    note, = make_notes(db, user, 1)
    assert client.patch(f"/api/notifications/{note.id}/read").status_code == 401


# --- end to end: events from other blueprints show up in the list (R10.1) -------

def test_events_from_other_blueprints_reach_the_list(client, auth_headers, board, column, user, other_user):
    other_headers = headers_for(other_user)

    # Ihsan adds Other to the board -> Other: board_member_added
    client.post(f"/api/boards/{board.id}/members", json={"email": other_user.email}, headers=auth_headers)
    # Ihsan creates a card assigned to Other -> Other: card_assigned
    card = client.post(f"/api/columns/{column.id}/cards", json={"title": "Ship", "assignee_id": other_user.id},
                       headers=auth_headers).get_json()["data"]
    # Other comments on Ihsan's card -> Ihsan: card_commented
    client.post(f"/api/cards/{card['id']}/comments", json={"content": "On it"}, headers=other_headers)

    theirs = client.get("/api/notifications", headers=other_headers).get_json()["data"]
    assert sorted(n["type"] for n in theirs["items"]) == [BOARD_MEMBER_ADDED, CARD_ASSIGNED]
    assert theirs["unread_count"] == 2

    mine = client.get("/api/notifications", headers=auth_headers).get_json()["data"]
    assert [(n["type"], n["card_id"], n["board_id"]) for n in mine["items"]] == [(CARD_COMMENTED, card["id"], board.id)]
