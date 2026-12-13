"""Database models (tables): User, Ticket, Comment, TicketHistory."""
from datetime import datetime, timezone

from .extensions import bcrypt, db

# Allowed values. Kept in one place so routes, validation and seed data agree.
ROLES = ("employee", "agent", "admin")
CATEGORIES = ("Hardware", "Software", "Network", "Account/Login", "Other")
PRIORITIES = ("Low", "Medium", "High", "Critical")
STATUSES = ("Open", "In Progress", "Resolved", "Closed")

TICKET_NUMBER_OFFSET = 1000  # ticket id 1 -> "HD-1001"


def utcnow():
    return datetime.now(timezone.utc)


def iso(dt):
    """Serialize a datetime as ISO-8601 UTC so the browser can convert it to local time."""
    if dt is None:
        return None
    if dt.tzinfo is None:  # SQLite returns naive datetimes; they are stored as UTC
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.isoformat()


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), nullable=False, default="employee", index=True)
    # Admins deactivate accounts instead of deleting them, so ticket history stays intact.
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    def set_password(self, password: str) -> None:
        self.password_hash = bcrypt.generate_password_hash(password).decode("utf-8")

    def check_password(self, password: str) -> bool:
        return bcrypt.check_password_hash(self.password_hash, password)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "email": self.email,
            "role": self.role,
            "is_active": self.is_active,
            "created_at": iso(self.created_at),
        }

    def to_summary(self):
        return {"id": self.id, "name": self.name, "email": self.email, "role": self.role}


class Ticket(db.Model):
    __tablename__ = "tickets"

    id = db.Column(db.Integer, primary_key=True)
    # Filled in right after the row gets its id (see routes/tickets.py create_ticket).
    ticket_number = db.Column(db.String(20), unique=True, index=True)
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=False)
    category = db.Column(db.String(30), nullable=False, index=True)
    priority = db.Column(db.String(20), nullable=False, default="Medium", index=True)
    status = db.Column(db.String(20), nullable=False, default="Open", index=True)
    resolution_note = db.Column(db.Text)
    created_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    assigned_to = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True, index=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, index=True)
    updated_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    creator = db.relationship("User", foreign_keys=[created_by], backref="created_tickets")
    assignee = db.relationship("User", foreign_keys=[assigned_to], backref="assigned_tickets")
    comments = db.relationship(
        "Comment", backref="ticket", cascade="all, delete-orphan", order_by="Comment.created_at"
    )
    history = db.relationship(
        "TicketHistory", backref="ticket", cascade="all, delete-orphan", order_by="TicketHistory.changed_at"
    )

    def to_dict(self):
        return {
            "id": self.id,
            "ticket_number": self.ticket_number,
            "title": self.title,
            "description": self.description,
            "category": self.category,
            "priority": self.priority,
            "status": self.status,
            "resolution_note": self.resolution_note,
            "created_by": self.creator.to_summary() if self.creator else None,
            "assigned_to": self.assignee.to_summary() if self.assignee else None,
            "created_at": iso(self.created_at),
            "updated_at": iso(self.updated_at),
        }


class Comment(db.Model):
    __tablename__ = "comments"

    id = db.Column(db.Integer, primary_key=True)
    ticket_id = db.Column(db.Integer, db.ForeignKey("tickets.id"), nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    message = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    author = db.relationship("User")

    def to_dict(self):
        return {
            "id": self.id,
            "ticket_id": self.ticket_id,
            "author": self.author.to_summary() if self.author else None,
            "message": self.message,
            "created_at": iso(self.created_at),
        }


class TicketHistory(db.Model):
    """Audit trail: one row for every status change (and other notable changes, via `note`)."""
    __tablename__ = "ticket_history"

    id = db.Column(db.Integer, primary_key=True)
    ticket_id = db.Column(db.Integer, db.ForeignKey("tickets.id"), nullable=False, index=True)
    changed_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    old_status = db.Column(db.String(20))
    new_status = db.Column(db.String(20))
    note = db.Column(db.Text)
    changed_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    user = db.relationship("User")

    def to_dict(self):
        return {
            "id": self.id,
            "ticket_id": self.ticket_id,
            "changed_by": self.user.to_summary() if self.user else None,
            "old_status": self.old_status,
            "new_status": self.new_status,
            "note": self.note,
            "changed_at": iso(self.changed_at),
        }
