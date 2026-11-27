"""Companies: R27.1-R27.4."""
from app.models import Board, Company
from tests.conftest import headers_for, make_user


def create(client, headers, name="Acme"):
    return client.post("/api/companies", json={"name": name}, headers=headers)


def test_create_and_list(client, auth_headers):
    res = create(client, auth_headers, "  Acme  ")
    assert res.status_code == 201
    assert res.get_json()["data"]["name"] == "Acme"
    assert res.get_json()["data"]["boards"] == []
    create(client, auth_headers, "Beta")
    assert [c["name"] for c in client.get("/api/companies", headers=auth_headers).get_json()["data"]] == ["Acme", "Beta"]


def test_validation(client, auth_headers):
    for bad in ({}, {"name": " "}, {"name": "x" * 101}, {"name": "ok", "owner_id": "x"}):
        assert client.post("/api/companies", json=bad, headers=auth_headers).status_code == 400


def test_list_only_my_companies(client, auth_headers, other_user):
    create(client, auth_headers)
    assert client.get("/api/companies", headers=headers_for(other_user)).get_json()["data"] == []


def test_link_board_and_see_it_listed(client, auth_headers, board):
    company = create(client, auth_headers).get_json()["data"]
    res = client.patch(f"/api/boards/{board.id}", json={"company_id": company["id"]}, headers=auth_headers)
    assert res.status_code == 200
    assert res.get_json()["data"]["company_id"] == company["id"]
    listed = client.get("/api/companies", headers=auth_headers).get_json()["data"]
    assert listed[0]["boards"] == [{"id": board.id, "name": "Launch"}]

    unlinked = client.patch(f"/api/boards/{board.id}", json={"company_id": None}, headers=auth_headers)
    assert unlinked.get_json()["data"]["company_id"] is None


def test_cannot_link_to_someone_elses_company(client, auth_headers, board, other_user):
    theirs = create(client, headers_for(other_user)).get_json()["data"]
    res = client.patch(f"/api/boards/{board.id}", json={"company_id": theirs["id"]}, headers=auth_headers)
    assert res.status_code == 400
    assert "company_id" in res.get_json()["details"]
    unknown = "00000000-0000-0000-0000-000000000000"
    assert client.patch(f"/api/boards/{board.id}", json={"company_id": unknown}, headers=auth_headers).status_code == 400


def test_user_role_cannot_link_board(client, auth_headers, board, add_member):
    member = make_user(name="Uma", email="uma@example.com")
    add_member(member)
    mine = create(client, headers_for(member)).get_json()["data"]
    res = client.patch(f"/api/boards/{board.id}", json={"company_id": mine["id"]}, headers=headers_for(member))
    assert res.status_code == 403


def test_rename_and_owner_only(client, auth_headers, other_user):
    company = create(client, auth_headers).get_json()["data"]
    assert client.patch(f"/api/companies/{company['id']}", json={"name": "Acme Inc"}, headers=auth_headers).get_json()["data"]["name"] == "Acme Inc"
    assert client.patch(f"/api/companies/{company['id']}", json={"name": "x"}, headers=headers_for(other_user)).status_code == 403
    assert client.delete(f"/api/companies/{company['id']}", headers=headers_for(other_user)).status_code == 403
    assert client.patch("/api/companies/00000000-0000-0000-0000-000000000000", json={"name": "x"}, headers=auth_headers).status_code == 404


def test_delete_unlinks_boards(client, auth_headers, board, db):
    company = create(client, auth_headers).get_json()["data"]
    client.patch(f"/api/boards/{board.id}", json={"company_id": company["id"]}, headers=auth_headers)
    res = client.delete(f"/api/companies/{company['id']}", headers=auth_headers)
    assert res.get_json() == {"data": {"id": company["id"], "deleted": True}}
    db.session.expire_all()
    assert db.session.get(Board, board.id).company_id is None
    assert Company.active().filter_by(id=company["id"]).first() is None
    assert client.get("/api/companies", headers=auth_headers).get_json()["data"] == []


def test_requires_token(client):
    assert client.get("/api/companies").status_code == 401
