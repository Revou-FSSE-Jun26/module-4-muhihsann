"""Comments blueprint: R9.1-R9.7, R10.1 (card_commented).

The four status codes BE-15 requires are the first four tests:
201 success, 400 missing content, 401 unauthenticated, 403 not the author.
"""
from datetime import timedelta

from app.models import CARD_COMMENTED, BoardMember, Comment, Notification, utcnow
from tests.conftest import headers_for, make_user


def comments_url(card):
    return f"/api/cards/{card.id}/comments"


# --- BE-15: the four required status codes --------------------------------------

def test_add_comment_returns_201(client, auth_headers, card, user):
    res = client.post(comments_url(card), json={"content": "  Looks good  "}, headers=auth_headers)
    assert res.status_code == 201
    data = res.get_json()["data"]
    assert data["content"] == "Looks good"
    assert data["card_id"] == card.id
    assert data["author"] == {"id": user.id, "name": "Ihsan"}
    assert Comment.active().filter_by(id=data["id"]).one().user_id == user.id


def test_add_comment_missing_content_returns_400(client, auth_headers, card):
    res = client.post(comments_url(card), json={}, headers=auth_headers)
    assert res.status_code == 400
    body = res.get_json()
    assert body["error"]
    assert "content" in body["details"]
    assert Comment.query.count() == 0


def test_add_comment_without_token_returns_401(client, card):
    res = client.post(comments_url(card), json={"content": "Hi"})
    assert res.status_code == 401
    assert set(res.get_json()) == {"error"}
    assert Comment.query.count() == 0


def test_edit_comment_not_owner_returns_403(client, comment, add_member, other_user):
    add_member(other_user)  # a board member, but not the author
    res = client.patch(f"/api/comments/{comment.id}", json={"content": "hijacked"},
                       headers=headers_for(other_user))
    assert res.status_code == 403
    assert "error" in res.get_json()
    assert Comment.active().filter_by(id=comment.id).one().content == "First!"


# --- add ------------------------------------------------------------------------

def test_add_comment_blank_content_returns_400(client, auth_headers, card):
    res = client.post(comments_url(card), json={"content": "    "}, headers=auth_headers)
    assert res.status_code == 400
    assert "content" in res.get_json()["details"]


def test_add_comment_too_long_returns_400(client, auth_headers, card):
    res = client.post(comments_url(card), json={"content": "x" * 2001}, headers=auth_headers)
    assert res.status_code == 400


def test_add_comment_rejects_unknown_fields(client, auth_headers, card, other_user):
    res = client.post(comments_url(card), json={"content": "Hi", "user_id": other_user.id}, headers=auth_headers)
    assert res.status_code == 400


def test_add_comment_non_member_returns_403(client, other_user_headers, card):
    assert client.post(comments_url(card), json={"content": "Hi"}, headers=other_user_headers).status_code == 403


def test_add_comment_on_deleted_card_returns_404(client, auth_headers, card, db):
    card.soft_delete()
    db.session.commit()
    assert client.post(comments_url(card), json={"content": "Hi"}, headers=auth_headers).status_code == 404


# --- notifications (R10.1) ------------------------------------------------------

def test_comment_notifies_card_creator_not_author(client, card, user, add_member, other_user):
    add_member(other_user)
    client.post(comments_url(card), json={"content": "Hi"}, headers=headers_for(other_user))
    notes = Notification.query.all()
    assert [(n.user_id, n.type, n.card_id) for n in notes] == [(user.id, CARD_COMMENTED, card.id)]
    assert "Other commented on Write specs" == notes[0].message


def test_comment_notifies_creator_and_assignee_once_each(client, card, user, add_member, other_user, db):
    third = make_user(name="Third", email="third@example.com")
    add_member(other_user)
    add_member(third)
    card.assignee_id = other_user.id
    db.session.commit()

    client.post(comments_url(card), json={"content": "Hi"}, headers=headers_for(third))
    assert sorted(n.user_id for n in Notification.query.all()) == sorted([user.id, other_user.id])


def test_author_commenting_on_own_card_gets_no_notification(client, auth_headers, card, user, db):
    card.assignee_id = user.id  # creator and assignee are both the author
    db.session.commit()
    client.post(comments_url(card), json={"content": "Note to self"}, headers=auth_headers)
    assert Notification.query.count() == 0


# --- list -----------------------------------------------------------------------

def test_list_comments_oldest_first_with_author(client, auth_headers, card, user, add_member, other_user, db):
    add_member(other_user)
    now = utcnow()
    db.session.add_all([
        Comment(card_id=card.id, user_id=other_user.id, content="second", created_at=now),
        Comment(card_id=card.id, user_id=user.id, content="first", created_at=now - timedelta(minutes=5)),
    ])
    db.session.commit()

    res = client.get(comments_url(card), headers=auth_headers)
    assert res.status_code == 200
    data = res.get_json()["data"]
    assert [c["content"] for c in data] == ["first", "second"]
    assert data[1]["author"] == {"id": other_user.id, "name": "Other"}


def test_list_comments_hides_deleted(client, auth_headers, comment, db):
    comment.soft_delete()
    db.session.commit()
    assert client.get(comments_url(comment.card), headers=auth_headers).get_json() == {"data": []}


def test_list_comments_non_member_returns_403(client, other_user_headers, card):
    assert client.get(comments_url(card), headers=other_user_headers).status_code == 403


def test_list_comments_without_token_returns_401(client, card):
    assert client.get(comments_url(card)).status_code == 401


def test_list_comments_on_deleted_card_returns_404(client, auth_headers, card, db):
    card.soft_delete()
    db.session.commit()
    assert client.get(comments_url(card), headers=auth_headers).status_code == 404


# --- edit -----------------------------------------------------------------------

def test_edit_own_comment(client, auth_headers, comment):
    res = client.patch(f"/api/comments/{comment.id}", json={"content": " Edited "}, headers=auth_headers)
    assert res.status_code == 200
    assert res.get_json()["data"]["content"] == "Edited"


def test_edit_comment_missing_or_blank_content_returns_400(client, auth_headers, comment):
    assert client.patch(f"/api/comments/{comment.id}", json={}, headers=auth_headers).status_code == 400
    assert client.patch(f"/api/comments/{comment.id}", json={"content": " "}, headers=auth_headers).status_code == 400


def test_edit_comment_without_token_returns_401(client, comment):
    assert client.patch(f"/api/comments/{comment.id}", json={"content": "x"}).status_code == 401


def test_edit_comment_after_leaving_board_returns_403(client, comment, board, user, db):
    """The author lost access to the board, so they can no longer edit what they wrote there."""
    BoardMember.active().filter_by(board_id=board.id, user_id=user.id).one().soft_delete()
    db.session.commit()
    res = client.patch(f"/api/comments/{comment.id}", json={"content": "x"}, headers=headers_for(user))
    assert res.status_code == 403


def test_edit_deleted_or_unknown_comment_returns_404(client, auth_headers, comment, db):
    assert client.patch("/api/comments/00000000-0000-0000-0000-000000000000",
                        json={"content": "x"}, headers=auth_headers).status_code == 404
    comment.soft_delete()
    db.session.commit()
    assert client.patch(f"/api/comments/{comment.id}", json={"content": "x"}, headers=auth_headers).status_code == 404


# --- delete ---------------------------------------------------------------------

def test_delete_own_comment(client, auth_headers, comment, db):
    res = client.delete(f"/api/comments/{comment.id}", headers=auth_headers)
    assert res.status_code == 200
    assert res.get_json() == {"data": {"id": comment.id, "deleted": True}}
    db.session.expire_all()
    assert db.session.get(Comment, comment.id).deleted_at is not None


def test_delete_comment_not_owner_returns_403(client, comment, add_member, other_user):
    add_member(other_user)
    res = client.delete(f"/api/comments/{comment.id}", headers=headers_for(other_user))
    assert res.status_code == 403
    assert Comment.active().filter_by(id=comment.id).first() is not None


def test_delete_comment_as_board_admin_not_author_returns_403(client, auth_headers, card, add_member, other_user, db):
    """Being the board admin does not let you delete other people's comments (R9.7)."""
    add_member(other_user)
    theirs = Comment(card_id=card.id, user_id=other_user.id, content="mine")
    db.session.add(theirs)
    db.session.commit()
    assert client.delete(f"/api/comments/{theirs.id}", headers=auth_headers).status_code == 403


def test_delete_comment_without_token_returns_401(client, comment):
    assert client.delete(f"/api/comments/{comment.id}").status_code == 401
