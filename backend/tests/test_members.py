"""Board membership routes: R12.1-R12.7, R10.1 (board_member_added)."""
from app.models import BOARD_MEMBER_ADDED, ROLE_ADMIN, BoardMember, Notification
from tests.conftest import headers_for, make_user


def members_url(board):
    return f"/api/boards/{board.id}/members"


# --- list -----------------------------------------------------------------------

def test_list_members_as_member(client, board, user, add_member):
    member = make_user(name="Member", email="member@example.com")
    add_member(member)
    res = client.get(members_url(board), headers=headers_for(member))
    assert res.status_code == 200
    assert res.get_json()["data"] == [
        {"user_id": user.id, "name": "Ihsan", "email": "ihsan@example.com", "role": "admin"},
        {"user_id": member.id, "name": "Member", "email": "member@example.com", "role": "member"},
    ]


def test_list_members_outsider_returns_403(client, board, other_user_headers):
    assert client.get(members_url(board), headers=other_user_headers).status_code == 403


# --- add ------------------------------------------------------------------------

def test_add_member_by_email_and_notify(client, auth_headers, board, other_user):
    res = client.post(members_url(board), json={"email": "  OTHER@example.com "}, headers=auth_headers)
    assert res.status_code == 201
    assert res.get_json()["data"] == {
        "user_id": other_user.id, "name": "Other", "email": "other@example.com", "role": "member",
    }
    note = Notification.query.filter_by(user_id=other_user.id).one()
    assert note.type == BOARD_MEMBER_ADDED
    assert note.board_id == board.id
    assert "Launch" in note.message


def test_add_member_as_admin_role(client, auth_headers, board, other_user):
    res = client.post(members_url(board), json={"email": other_user.email, "role": "admin"}, headers=auth_headers)
    assert res.status_code == 201
    assert res.get_json()["data"]["role"] == "admin"


def test_add_member_unknown_email_returns_404(client, auth_headers, board):
    res = client.post(members_url(board), json={"email": "nobody@example.com"}, headers=auth_headers)
    assert res.status_code == 404


def test_add_member_twice_returns_409(client, auth_headers, board, other_user):
    client.post(members_url(board), json={"email": other_user.email}, headers=auth_headers)
    res = client.post(members_url(board), json={"email": other_user.email}, headers=auth_headers)
    assert res.status_code == 409


def test_add_member_invalid_role_returns_400(client, auth_headers, board, other_user):
    res = client.post(members_url(board), json={"email": other_user.email, "role": "owner"}, headers=auth_headers)
    assert res.status_code == 400


def test_add_member_as_plain_member_returns_403(client, board, add_member, other_user):
    member = make_user(name="Member", email="member@example.com")
    add_member(member)
    res = client.post(members_url(board), json={"email": other_user.email}, headers=headers_for(member))
    assert res.status_code == 403


def test_re_adding_removed_member_restores_row(client, auth_headers, board, other_user):
    client.post(members_url(board), json={"email": other_user.email}, headers=auth_headers)
    client.delete(f"{members_url(board)}/{other_user.id}", headers=auth_headers)
    res = client.post(members_url(board), json={"email": other_user.email}, headers=auth_headers)
    assert res.status_code == 201
    assert BoardMember.query.filter_by(board_id=board.id, user_id=other_user.id).count() == 1


# --- change role ----------------------------------------------------------------

def test_promote_member_to_admin(client, auth_headers, board, add_member, other_user):
    add_member(other_user)
    res = client.patch(f"{members_url(board)}/{other_user.id}", json={"role": "admin"}, headers=auth_headers)
    assert res.status_code == 200
    assert res.get_json()["data"]["role"] == "admin"


def test_demoting_last_admin_returns_400(client, auth_headers, board, user):
    res = client.patch(f"{members_url(board)}/{user.id}", json={"role": "member"}, headers=auth_headers)
    assert res.status_code == 400
    assert BoardMember.active().filter_by(board_id=board.id, user_id=user.id).one().role == ROLE_ADMIN


def test_demote_admin_when_another_admin_exists(client, auth_headers, board, add_member, user, other_user):
    add_member(other_user, role=ROLE_ADMIN)
    res = client.patch(f"{members_url(board)}/{user.id}", json={"role": "member"}, headers=auth_headers)
    assert res.status_code == 200


def test_change_role_of_non_member_returns_404(client, auth_headers, board, other_user):
    res = client.patch(f"{members_url(board)}/{other_user.id}", json={"role": "admin"}, headers=auth_headers)
    assert res.status_code == 404


def test_change_role_as_plain_member_returns_403(client, board, add_member, user):
    member = make_user(name="Member", email="member@example.com")
    add_member(member)
    res = client.patch(f"{members_url(board)}/{user.id}", json={"role": "member"}, headers=headers_for(member))
    assert res.status_code == 403


# --- remove ---------------------------------------------------------------------

def test_remove_member(client, auth_headers, board, add_member, other_user):
    add_member(other_user)
    res = client.delete(f"{members_url(board)}/{other_user.id}", headers=auth_headers)
    assert res.status_code == 200
    assert res.get_json() == {"data": {"id": other_user.id, "deleted": True}}
    assert client.get(f"/api/boards/{board.id}", headers=headers_for(other_user)).status_code == 403


def test_removing_last_admin_returns_400(client, auth_headers, board, user):
    assert client.delete(f"{members_url(board)}/{user.id}", headers=auth_headers).status_code == 400


def test_remove_as_plain_member_returns_403(client, board, add_member, other_user):
    member = make_user(name="Member", email="member@example.com")
    add_member(member)
    add_member(other_user)
    res = client.delete(f"{members_url(board)}/{other_user.id}", headers=headers_for(member))
    assert res.status_code == 403
