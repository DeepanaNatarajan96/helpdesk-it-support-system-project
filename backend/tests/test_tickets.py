from .conftest import TICKET


def test_create_ticket_defaults(ticket):
    assert ticket["ticket_number"] == f"HD-{1000 + ticket['id']}"
    assert ticket["status"] == "Open"
    assert ticket["assigned_to"] is None


def test_ticket_numbers_are_unique(client, auth):
    numbers = {
        client.post("/api/tickets", json=TICKET, headers=auth["emp"]).get_json()["ticket"]["ticket_number"]
        for _ in range(3)
    }
    assert len(numbers) == 3


def test_create_ticket_requires_fields(client, auth):
    res = client.post("/api/tickets", json={"title": " ", "category": "Nope"}, headers=auth["emp"])
    assert res.status_code == 400
    assert set(res.get_json()["details"]) == {"title", "description", "category", "priority"}


def test_employee_only_sees_own_tickets(client, auth, ticket):
    assert client.get(f"/api/tickets/{ticket['id']}", headers=auth["emp2"]).status_code == 404
    assert client.get(f"/api/tickets/{ticket['id']}/comments", headers=auth["emp2"]).status_code == 404
    assert client.post(f"/api/tickets/{ticket['id']}/comments", json={"message": "hi"}, headers=auth["emp2"]).status_code == 404
    assert client.get("/api/tickets", headers=auth["emp2"]).get_json()["count"] == 0
    assert client.get("/api/tickets", headers=auth["emp"]).get_json()["count"] == 1


def test_agent_only_sees_assigned_tickets(client, auth, users, ticket):
    assert client.get(f"/api/tickets/{ticket['id']}", headers=auth["agent"]).status_code == 404
    client.put(f"/api/tickets/{ticket['id']}", json={"assigned_to": users["agent"]["id"]}, headers=auth["admin"])
    assert client.get(f"/api/tickets/{ticket['id']}", headers=auth["agent"]).status_code == 200
    assert client.get(f"/api/tickets/{ticket['id']}", headers=auth["agent2"]).status_code == 404


def test_admin_sees_all_and_filters(client, auth):
    client.post("/api/tickets", json=TICKET, headers=auth["emp"])
    client.post("/api/tickets", json={**TICKET, "category": "Hardware", "priority": "Low", "title": "Mouse"}, headers=auth["emp2"])
    assert client.get("/api/tickets", headers=auth["admin"]).get_json()["count"] == 2
    assert client.get("/api/tickets?category=Hardware", headers=auth["admin"]).get_json()["count"] == 1
    assert client.get("/api/tickets?q=mouse", headers=auth["admin"]).get_json()["count"] == 1
    assert client.get("/api/tickets?assigned=unassigned", headers=auth["admin"]).get_json()["count"] == 2
    by_priority = client.get("/api/tickets?sort=priority&order=asc", headers=auth["admin"]).get_json()["tickets"]
    assert [t["priority"] for t in by_priority] == ["Low", "High"]
    assert client.get("/api/tickets?status=Bogus", headers=auth["admin"]).status_code == 400


def test_employee_cannot_change_restricted_fields(client, auth, users, ticket):
    for payload in ({"status": "Resolved"}, {"priority": "Low"}, {"assigned_to": users["agent"]["id"]}):
        assert client.put(f"/api/tickets/{ticket['id']}", json=payload, headers=auth["emp"]).status_code == 403


def test_employee_can_edit_open_ticket_text(client, auth, ticket):
    res = client.put(f"/api/tickets/{ticket['id']}", json={"title": "Updated"}, headers=auth["emp"])
    assert res.status_code == 200 and res.get_json()["ticket"]["title"] == "Updated"


def test_agent_cannot_assign(client, auth, users, ticket):
    client.put(f"/api/tickets/{ticket['id']}", json={"assigned_to": users["agent"]["id"]}, headers=auth["admin"])
    res = client.put(f"/api/tickets/{ticket['id']}", json={"assigned_to": users["agent2"]["id"]}, headers=auth["agent"])
    assert res.status_code == 403


def test_cannot_assign_to_employee(client, auth, users, ticket):
    res = client.put(f"/api/tickets/{ticket['id']}", json={"assigned_to": users["emp2"]["id"]}, headers=auth["admin"])
    assert res.status_code == 400


def test_status_changes_are_recorded_in_history(client, auth, users, ticket):
    tid = ticket["id"]
    client.put(f"/api/tickets/{tid}", json={"assigned_to": users["agent"]["id"]}, headers=auth["admin"])
    assert client.put(f"/api/tickets/{tid}", json={"status": "In Progress"}, headers=auth["agent"]).status_code == 200

    # Resolving requires a resolution note.
    assert client.put(f"/api/tickets/{tid}", json={"status": "Resolved"}, headers=auth["agent"]).status_code == 400
    res = client.put(f"/api/tickets/{tid}", json={"status": "Resolved", "resolution_note": "Rebooted router"}, headers=auth["agent"])
    assert res.status_code == 200

    history = client.get(f"/api/tickets/{tid}/history", headers=auth["emp"]).get_json()["history"]
    transitions = [(h["old_status"], h["new_status"]) for h in history]
    assert transitions == [(None, "Open"), ("Open", "Open"), ("Open", "In Progress"), ("In Progress", "Resolved")]
    assert history[1]["note"] == "Assigned to Agent"

    # Once it's no longer Open, the employee can't edit it.
    assert client.put(f"/api/tickets/{tid}", json={"title": "x"}, headers=auth["emp"]).status_code == 403


def test_comments_belong_to_ticket_and_author(client, auth, ticket):
    res = client.post(f"/api/tickets/{ticket['id']}/comments", json={"message": "Any update?"}, headers=auth["emp"])
    assert res.status_code == 201
    comments = client.get(f"/api/tickets/{ticket['id']}/comments", headers=auth["emp"]).get_json()["comments"]
    assert len(comments) == 1
    assert comments[0]["author"]["email"] == "emp@test.com"
    assert comments[0]["ticket_id"] == ticket["id"]
    assert client.post(f"/api/tickets/{ticket['id']}/comments", json={"message": "  "}, headers=auth["emp"]).status_code == 400
