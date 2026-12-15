from app.core.config import get_settings
from tests.conftest import auth_headers, register

COOKIE = get_settings().refresh_cookie_name


def test_register_returns_tokens_cookie_and_seeds_categories(client):
    data = register(client, email="Bob@Example.com", name="  Bob  ")
    assert data["user"]["email"] == "bob@example.com"
    assert data["user"]["name"] == "Bob"
    assert data["user"]["currency"] == "INR"
    assert data["user"]["theme"] == "dark"
    assert "hashed_password" not in data["user"]
    assert client.cookies.get(COOKIE)
    cats = client.get("/api/categories", headers=auth_headers(data["access_token"])).json()
    assert len(cats) == 15
    assert {c["type"] for c in cats} == {"income", "expense"}
    assert all(c["is_default"] for c in cats)


def test_password_is_hashed(client, db):
    from app.models import User

    register(client)
    user = db.query(User).one()
    assert user.hashed_password != "Secret123"
    assert user.hashed_password.startswith("$2")


def test_duplicate_email_rejected(client):
    register(client)
    r = client.post("/api/auth/register", json={"name": "A", "email": "ALICE@example.com", "password": "Secret123"})
    assert r.status_code == 409


def test_weak_or_invalid_registration_rejected(client):
    bad = [
        {"name": "A", "email": "a@example.com", "password": "short1"},
        {"name": "A", "email": "a@example.com", "password": "onlyletters"},
        {"name": "A", "email": "not-an-email", "password": "Secret123"},
        {"name": "   ", "email": "a@example.com", "password": "Secret123"},
    ]
    for body in bad:
        assert client.post("/api/auth/register", json=body).status_code == 422, body


def test_login_success_and_failure(client):
    register(client)
    ok = client.post("/api/auth/login", json={"email": "ALICE@example.com", "password": "Secret123"})
    assert ok.status_code == 200
    assert ok.json()["access_token"]
    assert client.post("/api/auth/login", json={"email": "alice@example.com", "password": "Wrong123"}).status_code == 401
    assert client.post("/api/auth/login", json={"email": "nobody@example.com", "password": "Secret123"}).status_code == 401


def test_protected_routes_require_valid_token(client):
    assert client.get("/api/users/me").status_code == 401
    assert client.get("/api/users/me", headers=auth_headers("garbage")).status_code == 401
    assert client.get("/api/transactions").status_code == 401
    assert client.get("/api/dashboard").status_code == 401


def test_refresh_token_cannot_be_used_as_access_token(client):
    register(client)
    refresh = client.cookies.get(COOKIE)
    assert client.get("/api/users/me", headers=auth_headers(refresh)).status_code == 401


def test_refresh_issues_new_access_token(client):
    register(client)
    r = client.post("/api/auth/refresh")
    assert r.status_code == 200
    token = r.json()["access_token"]
    assert client.get("/api/users/me", headers=auth_headers(token)).status_code == 200


def test_refresh_without_cookie_fails(client):
    assert client.post("/api/auth/refresh").status_code == 401


def test_logout_revokes_tokens(client):
    data = register(client)
    headers = auth_headers(data["access_token"])
    old_refresh = client.cookies.get(COOKIE)
    assert client.post("/api/auth/logout").status_code == 204
    assert not client.cookies.get(COOKIE)
    # Both the old access token and the old refresh token are now rejected.
    assert client.get("/api/users/me", headers=headers).status_code == 401
    client.cookies.set(COOKIE, old_refresh, path="/api/auth")
    assert client.post("/api/auth/refresh").status_code == 401


def test_update_profile(client, alice):
    h = alice["headers"]
    r = client.patch("/api/users/me", headers=h, json={"name": "Alice B", "currency": "USD", "theme": "light"})
    assert r.status_code == 200
    body = r.json()
    assert (body["name"], body["currency"], body["theme"]) == ("Alice B", "USD", "light")
    assert client.patch("/api/users/me", headers=h, json={"currency": "JPY"}).status_code == 422
    assert client.patch("/api/users/me", headers=h, json={"theme": "blue"}).status_code == 422


def test_update_email_conflict(client, alice, make_user):
    make_user("taken@example.com")
    r = client.patch("/api/users/me", headers=alice["headers"], json={"email": "Taken@example.com"})
    assert r.status_code == 409
    r = client.patch("/api/users/me", headers=alice["headers"], json={"email": "new@example.com"})
    assert r.status_code == 200 and r.json()["email"] == "new@example.com"


def test_change_password(client, alice):
    h = alice["headers"]
    wrong = client.post("/api/users/me/password", headers=h, json={"current_password": "Nope1234", "new_password": "Better123"})
    assert wrong.status_code == 400
    ok = client.post("/api/users/me/password", headers=h, json={"current_password": "Secret123", "new_password": "Better123"})
    assert ok.status_code == 200
    # old access token revoked, new one works
    assert client.get("/api/users/me", headers=h).status_code == 401
    assert client.get("/api/users/me", headers=auth_headers(ok.json()["access_token"])).status_code == 200
    assert client.post("/api/auth/login", json={"email": "alice@example.com", "password": "Secret123"}).status_code == 401
    assert client.post("/api/auth/login", json={"email": "alice@example.com", "password": "Better123"}).status_code == 200
