"""Shared pytest fixtures. Tests use an in-memory SQLite DB - your real data is never touched."""
import os
import sys

import pytest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app import create_app  # noqa: E402
from app.extensions import db  # noqa: E402
from app.models import User  # noqa: E402
from config import TestConfig  # noqa: E402


@pytest.fixture()
def app():
    app = create_app(TestConfig)
    with app.app_context():
        db.create_all()
        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture()
def client(app):
    return app.test_client()


def make_user(name, email, role, password="Password123", active=True):
    user = User(name=name, email=email, role=role, is_active=active)
    user.set_password(password)
    db.session.add(user)
    db.session.commit()
    return user


def login(client, email, password="Password123"):
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.get_json()
    return {"Authorization": f"Bearer {res.get_json()['token']}"}


@pytest.fixture()
def users(app):
    """Creates one admin, two agents and two employees. Returns their auth headers + ids."""
    created = {
        "admin": make_user("Admin", "admin@test.com", "admin"),
        "agent": make_user("Agent", "agent@test.com", "agent"),
        "agent2": make_user("Agent Two", "agent2@test.com", "agent"),
        "emp": make_user("Emp", "emp@test.com", "employee"),
        "emp2": make_user("Emp Two", "emp2@test.com", "employee"),
    }
    return {key: {"id": u.id, "email": u.email} for key, u in created.items()}


@pytest.fixture()
def auth(client, users):
    return {key: login(client, info["email"]) for key, info in users.items()}


TICKET = {"title": "Wi-Fi down", "description": "No internet on floor 3", "category": "Network", "priority": "High"}


@pytest.fixture()
def ticket(client, auth):
    res = client.post("/api/tickets", json=TICKET, headers=auth["emp"])
    assert res.status_code == 201, res.get_json()
    return res.get_json()["ticket"]
