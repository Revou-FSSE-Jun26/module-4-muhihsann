"""Users blueprint: R15.1-R15.4."""


def test_get_me_returns_profile_without_password(client, auth_headers, user):
    res = client.get("/api/users/me", headers=auth_headers)
    assert res.status_code == 200
    data = res.get_json()["data"]
    assert data == {
        "id": user.id,
        "name": "Ihsan",
        "email": "ihsan@example.com",
        "created_at": data["created_at"],
    }


def test_get_me_requires_token(client):
    assert client.get("/api/users/me").status_code == 401


def test_patch_me_updates_name_and_email(client, auth_headers):
    res = client.patch("/api/users/me", json={"name": "Ihsan M", "email": "New@Example.com"}, headers=auth_headers)
    assert res.status_code == 200
    data = res.get_json()["data"]
    assert data["name"] == "Ihsan M"
    assert data["email"] == "new@example.com"


def test_patch_me_keeps_same_email(client, auth_headers):
    res = client.patch("/api/users/me", json={"email": "ihsan@example.com"}, headers=auth_headers)
    assert res.status_code == 200


def test_patch_me_rejects_password_field(client, auth_headers, user):
    res = client.patch("/api/users/me", json={"password": "newpassword123"}, headers=auth_headers)
    assert res.status_code == 400
    assert "password" in res.get_json()["details"]
    assert user.check_password("password123")


def test_patch_me_rejects_unknown_field(client, auth_headers):
    res = client.patch("/api/users/me", json={"role": "admin"}, headers=auth_headers)
    assert res.status_code == 400


def test_patch_me_empty_body_returns_400(client, auth_headers):
    res = client.patch("/api/users/me", json={}, headers=auth_headers)
    assert res.status_code == 400


def test_patch_me_blank_name_returns_400(client, auth_headers):
    res = client.patch("/api/users/me", json={"name": "  "}, headers=auth_headers)
    assert res.status_code == 400


def test_patch_me_taken_email_returns_409(client, auth_headers, other_user):
    res = client.patch("/api/users/me", json={"email": other_user.email}, headers=auth_headers)
    assert res.status_code == 409
    assert res.get_json() == {"error": "Email already registered"}


def test_patch_me_requires_token(client):
    assert client.patch("/api/users/me", json={"name": "x"}).status_code == 401


# --- password change (R29.1, R29.2) ---------------------------------------------

def change(client, headers, **body):
    return client.patch("/api/users/me/password", json=body, headers=headers)


def test_change_password_then_login_with_new_one(client, auth_headers, user):
    res = change(client, auth_headers, current_password="password123", new_password="betterpass456")
    assert res.status_code == 200
    assert res.get_json() == {"data": {"changed": True}}
    ok = client.post("/api/auth/login", json={"email": user.email, "password": "betterpass456"})
    old = client.post("/api/auth/login", json={"email": user.email, "password": "password123"})
    assert (ok.status_code, old.status_code) == (200, 401)


def test_wrong_current_password_returns_400(client, auth_headers, user):
    res = change(client, auth_headers, current_password="nope-nope", new_password="betterpass456")
    assert res.status_code == 400
    assert "current_password" in res.get_json()["details"]
    assert user.check_password("password123")


def test_new_password_rules(client, auth_headers):
    short = change(client, auth_headers, current_password="password123", new_password="short")
    same = change(client, auth_headers, current_password="password123", new_password="password123")
    assert (short.status_code, same.status_code) == (400, 400)
    assert "new_password" in short.get_json()["details"]
    assert "new_password" in same.get_json()["details"]
    assert change(client, auth_headers, new_password="betterpass456").status_code == 400
    assert change(client, auth_headers, current_password="password123", new_password="betterpass456", x=1).status_code == 400


def test_password_never_in_response_and_needs_token(client, auth_headers):
    res = change(client, auth_headers, current_password="password123", new_password="betterpass456")
    assert "password" not in str(res.get_json()).replace("changed", "")
    assert client.patch("/api/users/me/password", json={}).status_code == 401
