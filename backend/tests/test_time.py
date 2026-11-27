"""Time tracking: R21.1-R21.3, R19.6."""
from datetime import timedelta

from app.models import TimeEntry, utcnow
from tests.conftest import headers_for, make_user


def log(client, card, headers, **body):
    return client.post(f"/api/cards/{card.id}/time", json=body, headers=headers)


def test_log_time_returns_201_with_author(client, auth_headers, card, user):
    res = log(client, card, auth_headers, minutes=45, note="  pairing  ")
    assert res.status_code == 201
    data = res.get_json()["data"]
    assert (data["minutes"], data["note"], data["card_id"]) == (45, "pairing", card.id)
    assert data["author"] == {"id": user.id, "name": "Ihsan"}


def test_user_role_can_log_time(client, card, add_member):
    member = make_user(name="Uma", email="uma@example.com")
    add_member(member)
    assert log(client, card, headers_for(member), minutes=30).status_code == 201


def test_minutes_validation(client, auth_headers, card):
    for bad in ({}, {"minutes": 0}, {"minutes": 1441}, {"minutes": 1.5}, {"minutes": "30"}, {"minutes": None}):
        res = log(client, card, auth_headers, **bad)
        assert res.status_code == 400, bad
        assert "minutes" in res.get_json()["details"]
    assert log(client, card, auth_headers, minutes=1440).status_code == 201
    assert log(client, card, auth_headers, minutes=10, user_id="x").status_code == 400


def test_outsider_and_deleted_card(client, other_user_headers, auth_headers, card, db):
    assert log(client, card, other_user_headers, minutes=10).status_code == 403
    card.soft_delete()
    db.session.commit()
    assert log(client, card, auth_headers, minutes=10).status_code == 404


def test_list_time_newest_first_with_totals(client, auth_headers, card, user, add_member, db):
    other = make_user(name="Bea", email="bea@example.com")
    add_member(other)
    now = utcnow()
    db.session.add_all([
        TimeEntry(card_id=card.id, user_id=user.id, minutes=30, logged_at=now - timedelta(minutes=5)),
        TimeEntry(card_id=card.id, user_id=user.id, minutes=60, logged_at=now - timedelta(days=8)),  # last week
        TimeEntry(card_id=card.id, user_id=other.id, minutes=15, logged_at=now),
    ])
    gone = TimeEntry(card_id=card.id, user_id=user.id, minutes=999, logged_at=now)
    gone.soft_delete()
    db.session.add(gone)
    db.session.commit()

    res = client.get(f"/api/cards/{card.id}/time", headers=auth_headers)
    assert res.status_code == 200
    data = res.get_json()["data"]
    assert [e["minutes"] for e in data["items"]] == [15, 30, 60]
    assert data["total_minutes"] == 105
    assert data["my_week_minutes"] == 30


def test_list_time_empty_and_access(client, auth_headers, other_user_headers, card):
    assert client.get(f"/api/cards/{card.id}/time", headers=auth_headers).get_json()["data"] == {
        "items": [], "total_minutes": 0, "my_week_minutes": 0}
    assert client.get(f"/api/cards/{card.id}/time", headers=other_user_headers).status_code == 403
    assert client.get(f"/api/cards/{card.id}/time").status_code == 401
