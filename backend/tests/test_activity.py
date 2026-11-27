"""Activity feed: R23.1, R23.2."""
from app.models import Activity, BoardColumn
from tests.conftest import headers_for, make_user
from tests.test_boards import count_queries


def feed(client, headers, query=""):
    return client.get(f"/api/activity{query}", headers=headers)


def test_events_are_recorded_and_listed_newest_first(client, auth_headers, board, column, user, other_user, db):
    done = BoardColumn(board_id=board.id, name="Done", order=2048.0)
    db.session.add(done)
    db.session.commit()

    client.post(f"/api/boards/{board.id}/members", json={"email": other_user.email}, headers=auth_headers)
    card = client.post(f"/api/columns/{column.id}/cards", json={"title": "Ship"}, headers=auth_headers).get_json()["data"]
    client.post(f"/api/cards/{card['id']}/comments", json={"content": "go"}, headers=auth_headers)
    client.patch(f"/api/cards/{card['id']}/position", json={"column_id": done.id, "order": 1024.0}, headers=auth_headers)
    client.patch(f"/api/cards/{card['id']}", json={"is_completed": True}, headers=auth_headers)

    res = feed(client, auth_headers)
    assert res.status_code == 200
    data = res.get_json()["data"]
    assert data["total"] == 5
    assert [a["type"] for a in data["items"]] == [
        "card_completed", "card_moved", "comment_added", "card_created", "member_added"]
    moved = data["items"][1]
    assert moved["detail"] == "LAU-1 to Done"
    assert moved["card"] == {"id": card["id"], "code": "LAU-1", "title": "Ship"}
    assert moved["board"] == {"id": board.id, "name": "Launch"}
    assert moved["actor"] == {"id": user.id, "name": "Ihsan"}
    assert data["items"][4]["card"] is None
    assert data["items"][4]["detail"] == "Other"


def test_no_activity_for_same_column_reorder_or_repeat_complete(client, auth_headers, column, card):
    client.patch(f"/api/cards/{card.id}/position", json={"column_id": column.id, "order": 500.0}, headers=auth_headers)
    client.patch(f"/api/cards/{card.id}", json={"is_completed": True}, headers=auth_headers)
    client.patch(f"/api/cards/{card.id}", json={"is_completed": True}, headers=auth_headers)
    assert [a.type for a in Activity.query.all()] == ["card_completed"]


def test_feed_only_shows_my_boards(client, auth_headers, other_user, column):
    client.post(f"/api/columns/{column.id}/cards", json={"title": "Mine"}, headers=auth_headers)
    theirs = headers_for(other_user)
    assert feed(client, theirs).get_json()["data"]["total"] == 0


def test_removed_member_stops_seeing_the_feed(client, auth_headers, board, column, add_member, db):
    member = make_user(name="Uma", email="uma@example.com")
    add_member(member)
    client.post(f"/api/columns/{column.id}/cards", json={"title": "x"}, headers=auth_headers)
    assert feed(client, headers_for(member)).get_json()["data"]["total"] == 1
    client.delete(f"/api/boards/{board.id}/members/{member.id}", headers=auth_headers)
    assert feed(client, headers_for(member)).get_json()["data"]["total"] == 0


def test_pagination_and_validation(client, auth_headers, column):
    for i in range(5):
        client.post(f"/api/columns/{column.id}/cards", json={"title": f"c{i}"}, headers=auth_headers)
    data = feed(client, auth_headers, "?page=2&per_page=2").get_json()["data"]
    assert (data["page"], data["per_page"], data["total"], len(data["items"])) == (2, 2, 5, 2)
    for bad in ("?page=0", "?per_page=101", "?page=x", "?sort=new"):
        assert feed(client, auth_headers, bad).status_code == 400, bad
    assert client.get("/api/activity").status_code == 401


def test_feed_query_count_is_fixed(client, auth_headers, column, db):
    def run():
        db.session.expire_all()
        with count_queries(db) as q:
            feed(client, auth_headers)
        return len(q)

    client.post(f"/api/columns/{column.id}/cards", json={"title": "one"}, headers=auth_headers)
    few = run()
    for i in range(15):
        client.post(f"/api/columns/{column.id}/cards", json={"title": f"c{i}"}, headers=auth_headers)
    assert run() == few
