"""Demo data, inserted ONLY when you run:  flask seed-demo

Never runs automatically, so production data is never touched by accident.
"""
import random
from datetime import timedelta

from .extensions import db
from .models import TICKET_NUMBER_OFFSET, Comment, Ticket, TicketHistory, User, utcnow

DEMO_PASSWORD = "Password123"

DEMO_USERS = [
    ("Alex Admin", "admin@helpdesk.local", "admin"),
    ("Sam Support", "agent@helpdesk.local", "agent"),
    ("Riya Engineer", "agent2@helpdesk.local", "agent"),
    ("John Doe", "employee@helpdesk.local", "employee"),
    ("Maria Lopez", "employee2@helpdesk.local", "employee"),
]

# (title, description, category, priority)
DEMO_TICKETS = [
    ("Wi-Fi connection issue", "Office Wi-Fi on floor 3 keeps disconnecting every few minutes.", "Network", "High"),
    ("Need new mouse", "My mouse's scroll wheel stopped working.", "Hardware", "Medium"),
    ("Email not working", "Outlook shows 'Disconnected' and won't sync new mail.", "Software", "Low"),
    ("VPN not working", "Cannot connect to the company VPN from home since this morning.", "Network", "High"),
    ("Printer issue", "The 2nd floor printer jams on every double-sided job.", "Hardware", "Medium"),
    ("Access denied to shared drive", "I get 'Access denied' when opening the Finance shared folder.", "Account/Login", "Low"),
    ("Laptop overheating", "Laptop fan is very loud and the machine shuts down under load.", "Hardware", "Critical"),
    ("Password reset", "Locked out of my account after too many attempts.", "Account/Login", "High"),
    ("Install design software", "Please install the approved design tool on my workstation.", "Software", "Low"),
    ("Monitor flickering", "External monitor flickers when connected through the dock.", "Hardware", "Medium"),
    ("Slow internet", "Downloads are extremely slow in meeting room B.", "Network", "Medium"),
    ("Teams crashes on start", "The chat app crashes immediately after the splash screen.", "Software", "High"),
    ("New employee account", "Please create accounts for a new team member starting Monday.", "Account/Login", "Medium"),
    ("Keyboard keys sticking", "Several keys on my keyboard stick after the coffee incident.", "Hardware", "Low"),
    ("Conference room projector", "Projector in room A shows no signal over HDMI.", "Other", "Medium"),
    ("Database tool license expired", "SQL client says the license has expired.", "Software", "Critical"),
    ("Phone extension not ringing", "My desk phone extension doesn't ring for incoming calls.", "Other", "Low"),
    ("Two-factor setup help", "I changed phones and need to move my authenticator.", "Account/Login", "Medium"),
]


def seed_demo_data():
    """Create demo users/tickets. Returns False if demo data already exists."""
    if User.query.filter_by(email="admin@helpdesk.local").first():
        return False

    rng = random.Random(42)  # fixed seed -> same demo data every time
    users = {}
    for name, email, role in DEMO_USERS:
        user = User(name=name, email=email, role=role, created_at=utcnow() - timedelta(days=40))
        user.set_password(DEMO_PASSWORD)
        db.session.add(user)
        users[email] = user
    db.session.flush()

    admin = users["admin@helpdesk.local"]
    agents = [users["agent@helpdesk.local"], users["agent2@helpdesk.local"]]
    employees = [users["employee@helpdesk.local"], users["employee2@helpdesk.local"]]
    now = utcnow()

    for i, (title, description, category, priority) in enumerate(DEMO_TICKETS):
        created = now - timedelta(days=rng.randint(0, 28), hours=rng.randint(0, 20))
        owner = employees[i % 2]
        ticket = Ticket(
            title=title, description=description, category=category, priority=priority,
            status="Open", created_by=owner.id, created_at=created, updated_at=created,
        )
        db.session.add(ticket)
        db.session.flush()
        ticket.ticket_number = f"HD-{TICKET_NUMBER_OFFSET + ticket.id}"
        db.session.add(TicketHistory(ticket_id=ticket.id, changed_by=owner.id, new_status="Open",
                                     note="Ticket created", changed_at=created))

        # Move most tickets through the workflow so the dashboards have something to show.
        outcome = rng.choice(["Open", "In Progress", "In Progress", "Resolved", "Resolved", "Resolved", "Closed"])
        if outcome == "Open" and i % 3 == 0:
            continue  # leave some tickets unassigned
        agent = agents[i % 2]
        t = created + timedelta(hours=2)
        ticket.assigned_to = agent.id
        db.session.add(TicketHistory(ticket_id=ticket.id, changed_by=admin.id, old_status="Open",
                                     new_status="Open", note=f"Assigned to {agent.name}", changed_at=t))
        if outcome == "Open":
            ticket.updated_at = t
            continue

        t += timedelta(hours=3)
        ticket.status = "In Progress"
        db.session.add(TicketHistory(ticket_id=ticket.id, changed_by=agent.id, old_status="Open",
                                     new_status="In Progress", changed_at=t))
        db.session.add(Comment(ticket_id=ticket.id, user_id=agent.id, created_at=t,
                               message="Thanks for reporting this. I'm looking into it now."))
        if outcome in ("Resolved", "Closed"):
            t = min(t + timedelta(hours=rng.randint(4, 40)), now)
            ticket.status = "Resolved"
            ticket.resolution_note = "Issue fixed and verified with the user."
            db.session.add(TicketHistory(ticket_id=ticket.id, changed_by=agent.id, old_status="In Progress",
                                         new_status="Resolved", changed_at=t))
            db.session.add(Comment(ticket_id=ticket.id, user_id=owner.id, created_at=t,
                                   message="Confirmed, it's working now. Thank you!"))
        if outcome == "Closed":
            t = min(t + timedelta(hours=12), now)
            ticket.status = "Closed"
            db.session.add(TicketHistory(ticket_id=ticket.id, changed_by=admin.id, old_status="Resolved",
                                         new_status="Closed", changed_at=t))
        ticket.updated_at = t

    db.session.commit()
    return True
