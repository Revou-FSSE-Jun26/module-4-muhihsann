"""Auth blueprint: R1.1-R1.3, R2.1-R2.2, R3.4."""
from datetime import datetime, timezone

from flask_jwt_extended import decode_token

from app.models import User

VALID = {"name": "Ihsan", "email": "ihsan@example.com", "password": "password123"}


def register(client, **overrides):
    return client.post("/api/auth/register", json={**VALID, **overrides})


# --- register -------------------------------------------------------------------

def test_register_creates_user_with_hashed_password(client):
    res = register(client)
    assert res.status_code == 201
    body = res.get_json()["data"]
    assert body["email"] == "ihsan@example.com"
    assert body["name"] == "Ihsan"
    assert "password" not in body and "password_hash" not in body

    user = User.query.filter_by(email="ihsan@example.com").one()
    assert user.password_hash != "password123"
    assert user.check_password("password123")


def test_register_normalizes_email(client):
    res = register(client, email="  Ihsan@Example.COM ")
    assert res.status_code == 201
    assert res.get_json()["data"]["email"] == "ihsan@example.com"


def test_register_duplicate_email_returns_409(client):
    register(client)
    res = register(client, email="IHSAN@example.com")
    assert res.status_code == 409
    assert res.get_json() == {"error": "Email already registered"}


def test_register_missing_fields_returns_400_with_details(client):
    res = client.post("/api/auth/register", json={})
    assert res.status_code == 400
    body = res.get_json()
    assert "error" in body
    assert set(body["details"]) == {"name", "email", "password"}


def test_register_short_password_returns_400(client):
    res = register(client, password="short")
    assert res.status_code == 400
    assert "password" in res.get_json()["details"]


def test_register_invalid_email_returns_400(client):
    res = register(client, email="not-an-email")
    assert res.status_code == 400
    assert "email" in res.get_json()["details"]


def test_register_blank_name_returns_400(client):
    res = register(client, name="   ")
    assert res.status_code == 400
    assert "name" in res.get_json()["details"]


def test_register_rejects_unknown_fields(client):
    res = register(client, is_admin=True)
    assert res.status_code == 400


def test_register_non_json_body_returns_400(client):
    res = client.post("/api/auth/register", data="nope", content_type="text/plain")
    assert res.status_code == 400
    assert "error" in res.get_json()


# --- login ----------------------------------------------------------------------

def test_login_returns_token_with_24h_expiry(app, client):
    register(client)
    res = client.post("/api/auth/login", json={"email": VALID["email"], "password": VALID["password"]})
    assert res.status_code == 200
    data = res.get_json()["data"]
    assert data["expires_in"] == 24 * 60 * 60
    assert data["user"]["email"] == VALID["email"]
    assert "password_hash" not in data["user"]

    claims = decode_token(data["token"])
    lifetime = claims["exp"] - claims["iat"]
    assert lifetime == 24 * 60 * 60
    assert claims["exp"] > datetime.now(timezone.utc).timestamp()


def test_login_token_works_on_protected_route(client):
    register(client)
    token = client.post("/api/auth/login", json={"email": VALID["email"], "password": VALID["password"]}).get_json()["data"]["token"]
    res = client.get("/api/users/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200


def test_login_wrong_password_returns_401(client):
    register(client)
    res = client.post("/api/auth/login", json={"email": VALID["email"], "password": "wrong-password"})
    assert res.status_code == 401
    assert res.get_json() == {"error": "Invalid email or password"}


def test_login_unknown_email_returns_same_401_message(client):
    res = client.post("/api/auth/login", json={"email": "nobody@example.com", "password": "password123"})
    assert res.status_code == 401
    assert res.get_json() == {"error": "Invalid email or password"}


def test_login_missing_fields_returns_400(client):
    res = client.post("/api/auth/login", json={})
    assert res.status_code == 400


# --- R3.4: protected routes reject missing or bad tokens -------------------------

def test_protected_route_without_token_returns_401_envelope(client):
    res = client.get("/api/users/me")
    assert res.status_code == 401
    assert set(res.get_json()) == {"error"}


def test_protected_route_with_garbage_token_returns_401(client):
    res = client.get("/api/users/me", headers={"Authorization": "Bearer not.a.token"})
    assert res.status_code == 401
    assert "error" in res.get_json()
