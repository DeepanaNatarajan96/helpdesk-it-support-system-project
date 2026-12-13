from .conftest import TICKET


def test_user_management_is_admin_only(client, auth, users):
    assert client.get("/api/users", headers=auth["admin"]).status_code == 200
    assert client.get("/api/users", headers=auth["agent"]).status_code == 403
    assert client.get("/api/users", headers=auth["emp"]).status_code == 403
    assert client.put(f"/api/users/{users['emp']['id']}", json={"role": "admin"}, headers=auth["emp"]).status_code == 403
    assert client.post("/api/users", json={}, headers=auth["agent"]).status_code == 403


def test_agents_list(client, auth):
    assert client.get("/api/users/agents", headers=auth["emp"]).status_code == 403
    agents = client.get("/api/users/agents", headers=auth["admin"]).get_json()["agents"]
    assert {a["role"] for a in agents} == {"agent", "admin"}


def test_admin_creates_agent_and_changes_role(client, auth):
    res = client.post("/api/users", json={
        "name": "New Agent", "email": "na@test.com", "password": "Password123", "role": "agent",
    }, headers=auth["admin"])
    assert res.status_code == 201
    uid = res.get_json()["user"]["id"]
    res = client.put(f"/api/users/{uid}", json={"role": "employee"}, headers=auth["admin"])
    assert res.get_json()["user"]["role"] == "employee"


def test_admin_cannot_demote_or_deactivate_self(client, auth, users):
    uid = users["admin"]["id"]
    assert client.put(f"/api/users/{uid}", json={"role": "agent"}, headers=auth["admin"]).status_code == 400
    assert client.put(f"/api/users/{uid}", json={"is_active": False}, headers=auth["admin"]).status_code == 400


def test_deactivating_agent_unassigns_open_tickets(client, auth, users, ticket):
    client.put(f"/api/tickets/{ticket['id']}", json={"assigned_to": users["agent"]["id"]}, headers=auth["admin"])
    client.put(f"/api/users/{users['agent']['id']}", json={"is_active": False}, headers=auth["admin"])
    t = client.get(f"/api/tickets/{ticket['id']}", headers=auth["admin"]).get_json()["ticket"]
    assert t["assigned_to"] is None


def test_dashboard_counts_match_and_are_scoped(client, auth, users):
    for _ in range(3):
        client.post("/api/tickets", json=TICKET, headers=auth["emp"])
    t = client.post("/api/tickets", json={**TICKET, "priority": "Low", "category": "Software"}, headers=auth["emp2"]).get_json()["ticket"]
    client.put(f"/api/tickets/{t['id']}", json={"assigned_to": users["agent"]["id"], "status": "Resolved",
                                                  "resolution_note": "done"}, headers=auth["admin"])

    admin = client.get("/api/dashboard/stats", headers=auth["admin"]).get_json()
    assert admin["totals"]["total"] == 4
    assert admin["totals"]["open"] == 3
    assert admin["totals"]["resolved"] == 1
    assert admin["totals"]["high_priority"] == 3
    assert {c["name"]: c["value"] for c in admin["by_category"]}["Network"] == 3
    assert len(admin["trend"]) == 30
    assert sum(d["created"] for d in admin["trend"]) == 4
    assert sum(d["resolved"] for d in admin["trend"]) == 1

    emp = client.get("/api/dashboard/stats", headers=auth["emp"]).get_json()
    assert emp["totals"]["total"] == 3
    agent = client.get("/api/dashboard/stats", headers=auth["agent"]).get_json()
    assert agent["totals"]["total"] == 1
    assert client.get("/api/dashboard/stats", headers=auth["agent2"]).get_json()["totals"]["total"] == 0
