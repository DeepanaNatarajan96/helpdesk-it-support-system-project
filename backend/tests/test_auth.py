from app.models import User

from .conftest import make_user


def test_health(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.get_json()["status"] == "ok"


def test_register_creates_employee_and_hashes_password(client):
    res = client.post("/api/auth/register", json={
        "name": "New Person", "email": "New@Test.com", "password": "Secret123", "role": "admin",
    })
    assert res.status_code == 201
    body = res.get_json()
    assert body["token"]
    assert body["user"]["role"] == "employee"  # "role" in the request is ignored
    assert body["user"]["email"] == "new@test.com"

    user = User.query.filter_by(email="new@test.com").one()
    assert user.password_hash != "Secret123"
    assert user.password_hash.startswith("$2")  # bcrypt
    assert "password_hash" not in body["user"]


def test_register_rejects_invalid_input(client):
    res = client.post("/api/auth/register", json={"name": "", "email": "not-an-email", "password": "short"})
    assert res.status_code == 400
    details = res.get_json()["details"]
    assert set(details) == {"name", "email", "password"}


def test_register_rejects_duplicate_email(client):
    payload = {"name": "A", "email": "dup@test.com", "password": "Secret123"}
    assert client.post("/api/auth/register", json=payload).status_code == 201
    assert client.post("/api/auth/register", json={**payload, "email": "DUP@test.com"}).status_code == 409


def test_login_success_and_me(client, app):
    make_user("Emp", "emp@test.com", "employee")
    res = client.post("/api/auth/login", json={"email": "emp@test.com", "password": "Password123"})
    assert res.status_code == 200
    token = res.get_json()["token"]
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.get_json()["user"]["email"] == "emp@test.com"


def test_login_wrong_password(client, app):
    make_user("Emp", "emp@test.com", "employee")
    res = client.post("/api/auth/login", json={"email": "emp@test.com", "password": "Wrong1234"})
    assert res.status_code == 401


def test_deactivated_user_cannot_login_or_use_token(client, app):
    user = make_user("Emp", "emp@test.com", "employee")
    token = client.post("/api/auth/login", json={"email": "emp@test.com", "password": "Password123"}).get_json()["token"]
    user.is_active = False
    from app.extensions import db
    db.session.commit()
    assert client.post("/api/auth/login", json={"email": "emp@test.com", "password": "Password123"}).status_code == 403
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 401


def test_protected_routes_require_token(client):
    assert client.get("/api/tickets").status_code == 401
    assert client.get("/api/auth/me", headers={"Authorization": "Bearer garbage"}).status_code == 401


def test_update_profile_and_password(client, auth):
    res = client.put("/api/auth/me", json={"name": "Renamed"}, headers=auth["emp"])
    assert res.status_code == 200 and res.get_json()["user"]["name"] == "Renamed"

    bad = client.put("/api/auth/me", json={"current_password": "nope", "new_password": "NewPass123"}, headers=auth["emp"])
    assert bad.status_code == 400

    ok = client.put("/api/auth/me", json={"current_password": "Password123", "new_password": "NewPass123"}, headers=auth["emp"])
    assert ok.status_code == 200
    assert client.post("/api/auth/login", json={"email": "emp@test.com", "password": "NewPass123"}).status_code == 200
