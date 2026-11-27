"""Board notes: R26.1-R26.3."""
import pytest

from app.models import Note
from tests.conftest import headers_for, make_user


@pytest.fixture
def uma(add_member):
    member = make_user(name="Uma", email="uma@example.com")
    add_member(member)
    return member


def notes_url(board):
    return f"/api/boards/{board.id}/notes"


def test_create_and_list_newest_first(client, auth_headers, board, user):
    first = client.post(notes_url(board), json={"title": "  Kickoff ", "content": "Agenda"}, headers=auth_headers)
    assert first.status_code == 201
    data = first.get_json()["data"]
    assert (data["title"], data["content"], data["board_id"]) == ("Kickoff", "Agenda", board.id)
    assert data["author"] == {"id": user.id, "name": "Ihsan"}
    client.post(notes_url(board), json={"title": "Retro"}, headers=auth_headers)

    listed = client.get(notes_url(board), headers=auth_headers).get_json()["data"]
    assert [n["title"] for n in listed] == ["Retro", "Kickoff"]
    assert listed[0]["content"] == ""


def test_validation(client, auth_headers, board):
    for bad in ({}, {"title": "  "}, {"title": "x" * 201}, {"title": "ok", "content": "x" * 20001}, {"title": "ok", "user_id": "x"}):
        assert client.post(notes_url(board), json=bad, headers=auth_headers).status_code == 400, list(bad)


def test_user_role_can_write_and_edit_own_note(client, board, uma):
    note = client.post(notes_url(board), json={"title": "Mine"}, headers=headers_for(uma)).get_json()["data"]
    res = client.patch(f"/api/notes/{note['id']}", json={"content": "updated"}, headers=headers_for(uma))
    assert res.status_code == 200
    assert res.get_json()["data"]["content"] == "updated"
    assert client.delete(f"/api/notes/{note['id']}", headers=headers_for(uma)).status_code == 200


def test_user_cannot_change_someone_elses_note(client, auth_headers, board, uma):
    note = client.post(notes_url(board), json={"title": "Admin note"}, headers=auth_headers).get_json()["data"]
    assert client.patch(f"/api/notes/{note['id']}", json={"title": "x"}, headers=headers_for(uma)).status_code == 403
    assert client.delete(f"/api/notes/{note['id']}", headers=headers_for(uma)).status_code == 403


def test_admin_can_change_a_users_note(client, auth_headers, board, uma):
    note = client.post(notes_url(board), json={"title": "Uma's"}, headers=headers_for(uma)).get_json()["data"]
    assert client.patch(f"/api/notes/{note['id']}", json={"title": "Edited"}, headers=auth_headers).status_code == 200
    res = client.delete(f"/api/notes/{note['id']}", headers=auth_headers)
    assert res.get_json() == {"data": {"id": note["id"], "deleted": True}}
    assert Note.active().filter_by(id=note["id"]).first() is None


def test_outsider_and_missing(client, auth_headers, other_user_headers, board):
    assert client.get(notes_url(board), headers=other_user_headers).status_code == 403
    assert client.post(notes_url(board), json={"title": "x"}, headers=other_user_headers).status_code == 403
    note = client.post(notes_url(board), json={"title": "x"}, headers=auth_headers).get_json()["data"]
    assert client.patch(f"/api/notes/{note['id']}", json={"title": "y"}, headers=other_user_headers).status_code == 403
    assert client.patch("/api/notes/00000000-0000-0000-0000-000000000000", json={"title": "y"}, headers=auth_headers).status_code == 404
    assert client.patch(f"/api/notes/{note['id']}", json={}, headers=auth_headers).status_code == 400
    assert client.get(notes_url(board)).status_code == 401


def test_deleted_board_hides_notes(client, auth_headers, board, db):
    client.post(notes_url(board), json={"title": "x"}, headers=auth_headers)
    board.soft_delete()
    db.session.commit()
    assert client.get(notes_url(board), headers=auth_headers).status_code == 404
