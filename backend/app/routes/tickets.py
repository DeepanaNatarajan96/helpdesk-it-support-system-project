"""Ticket endpoints. Every route checks role AND ownership on the server side.

Who can see which tickets:
  employee -> only tickets they created
  agent    -> only tickets assigned to them
  admin    -> all tickets
"""
from flask import Blueprint, jsonify, request
from flask_jwt_extended import current_user, jwt_required
from sqlalchemy import case, or_

from ..extensions import db
from ..models import (
    CATEGORIES, PRIORITIES, STATUSES, TICKET_NUMBER_OFFSET, Comment, Ticket, TicketHistory, User, utcnow,
)
from ..utils.decorators import error
from ..utils.validation import clean_str

tickets_bp = Blueprint("tickets", __name__)

# Which fields each role may change with PUT /api/tickets/<id>.
EDITABLE_FIELDS = {
    "employee": {"title", "description", "category"},  # only while the ticket is still Open
    "agent": {"status", "priority", "resolution_note"},
    "admin": {"title", "description", "category", "status", "priority", "resolution_note", "assigned_to"},
}

PRIORITY_RANK = case({p: i for i, p in enumerate(PRIORITIES)}, value=Ticket.priority)
STATUS_RANK = case({s: i for i, s in enumerate(STATUSES)}, value=Ticket.status)
SORTABLE = {
    "created_at": Ticket.created_at,
    "updated_at": Ticket.updated_at,
    "priority": PRIORITY_RANK,
    "status": STATUS_RANK,
    "ticket_number": Ticket.id,
    "title": Ticket.title,
}


def visible_tickets_query(user):
    """Base query limited to the tickets this user is allowed to see."""
    query = Ticket.query
    if user.role == "employee":
        query = query.filter(Ticket.created_by == user.id)
    elif user.role == "agent":
        query = query.filter(Ticket.assigned_to == user.id)
    return query


def get_visible_ticket(ticket_id):
    """Return the ticket, or None if it doesn't exist OR the user may not see it.

    We answer 404 in both cases so users can't discover other people's tickets.
    """
    return visible_tickets_query(current_user).filter(Ticket.id == ticket_id).first()


def validate_ticket_fields(data, partial=False):
    """Validate title/description/category/priority. Returns (cleaned_values, errors)."""
    values, errors = {}, {}

    if not partial or "title" in data:
        title = clean_str(data.get("title"))
        if not title:
            errors["title"] = "Title is required."
        elif len(title) > 200:
            errors["title"] = "Title must be at most 200 characters."
        values["title"] = title

    if not partial or "description" in data:
        description = clean_str(data.get("description"))
        if not description:
            errors["description"] = "Description is required."
        elif len(description) > 5000:
            errors["description"] = "Description must be at most 5000 characters."
        values["description"] = description

    if not partial or "category" in data:
        category = data.get("category")
        if category not in CATEGORIES:
            errors["category"] = f"Category must be one of: {', '.join(CATEGORIES)}."
        values["category"] = category

    if not partial or "priority" in data:
        priority = data.get("priority")
        if priority not in PRIORITIES:
            errors["priority"] = f"Priority must be one of: {', '.join(PRIORITIES)}."
        values["priority"] = priority

    return values, errors


@tickets_bp.post("")
@jwt_required()
def create_ticket():
    data = request.get_json(silent=True) or {}
    values, errors = validate_ticket_fields(data)
    if errors:
        return error("Please fix the highlighted fields.", 400, errors)

    ticket = Ticket(**values, status="Open", created_by=current_user.id)
    db.session.add(ticket)
    db.session.flush()  # assigns ticket.id without committing yet
    # The id is unique, so the derived number is unique too: id 1 -> HD-1001.
    ticket.ticket_number = f"HD-{TICKET_NUMBER_OFFSET + ticket.id}"
    db.session.add(TicketHistory(
        ticket_id=ticket.id, changed_by=current_user.id,
        old_status=None, new_status="Open", note="Ticket created",
    ))
    db.session.commit()
    return jsonify({"message": f"Ticket {ticket.ticket_number} created.", "ticket": ticket.to_dict()}), 201


@tickets_bp.get("")
@jwt_required()
def list_tickets():
    """List tickets visible to the current user.

    Query parameters (all optional):
      q         search text (ticket number, title or description)
      status, priority, category   exact-match filters
      assigned  "unassigned" | "assigned" | <agent id>    (admin only)
      sort      created_at | updated_at | priority | status | ticket_number | title
      order     asc | desc   (default desc)
      limit     max number of results
    """
    args = request.args
    query = visible_tickets_query(current_user)

    q = clean_str(args.get("q"))
    if q:
        like = f"%{q}%"
        query = query.filter(or_(
            Ticket.ticket_number.ilike(like), Ticket.title.ilike(like), Ticket.description.ilike(like)
        ))

    for field, allowed in (("status", STATUSES), ("priority", PRIORITIES), ("category", CATEGORIES)):
        value = args.get(field)
        if value:
            if value not in allowed:
                return error(f"Invalid {field} filter.", 400)
            query = query.filter(getattr(Ticket, field) == value)

    assigned = args.get("assigned")
    if assigned and current_user.role == "admin":
        if assigned == "unassigned":
            query = query.filter(Ticket.assigned_to.is_(None))
        elif assigned == "assigned":
            query = query.filter(Ticket.assigned_to.isnot(None))
        elif assigned.isdigit():
            query = query.filter(Ticket.assigned_to == int(assigned))
        else:
            return error("Invalid assigned filter.", 400)

    sort_col = SORTABLE.get(args.get("sort", "created_at"))
    if sort_col is None:
        return error("Invalid sort field.", 400)
    order = args.get("order", "desc")
    query = query.order_by(sort_col.asc() if order == "asc" else sort_col.desc(), Ticket.id.desc())

    limit = args.get("limit", type=int)
    if limit:
        query = query.limit(min(max(limit, 1), 500))

    tickets = query.all()
    return jsonify({"tickets": [t.to_dict() for t in tickets], "count": len(tickets)})


@tickets_bp.get("/<int:ticket_id>")
@jwt_required()
def get_ticket(ticket_id):
    ticket = get_visible_ticket(ticket_id)
    if not ticket:
        return error("Ticket not found.", 404)
    return jsonify({
        "ticket": ticket.to_dict(),
        "comments": [c.to_dict() for c in ticket.comments],
        "history": [h.to_dict() for h in ticket.history],
    })


@tickets_bp.put("/<int:ticket_id>")
@jwt_required()
def update_ticket(ticket_id):
    ticket = get_visible_ticket(ticket_id)
    if not ticket:
        return error("Ticket not found.", 404)

    data = request.get_json(silent=True) or {}
    if not data:
        return error("No changes were provided.", 400)

    role = current_user.role
    forbidden = set(data) - EDITABLE_FIELDS[role]
    if forbidden:
        return error(f"You are not allowed to change: {', '.join(sorted(forbidden))}.", 403)
    if role == "employee" and ticket.status != "Open":
        return error("You can only edit a ticket while it is still Open.", 403)

    values, errors = validate_ticket_fields(data, partial=True)

    if "status" in data and data["status"] not in STATUSES:
        errors["status"] = f"Status must be one of: {', '.join(STATUSES)}."

    if "resolution_note" in data:
        note = clean_str(data.get("resolution_note"))
        if len(note) > 5000:
            errors["resolution_note"] = "Resolution note must be at most 5000 characters."
        values["resolution_note"] = note or None

    new_assignee = ticket.assignee
    if "assigned_to" in data:
        assignee_id = data.get("assigned_to")
        if assignee_id in (None, ""):
            new_assignee = None
        else:
            try:
                new_assignee = db.session.get(User, int(assignee_id))
            except (TypeError, ValueError):
                new_assignee = None
            if not new_assignee or new_assignee.role not in ("agent", "admin") or not new_assignee.is_active:
                errors["assigned_to"] = "Tickets can only be assigned to an active agent or admin."

    # A ticket can't be marked Resolved without explaining how it was fixed.
    new_status = data.get("status", ticket.status)
    final_note = values.get("resolution_note", ticket.resolution_note)
    if new_status == "Resolved" and new_status != ticket.status and not final_note:
        errors["resolution_note"] = "Please add a resolution note before marking the ticket Resolved."

    if errors:
        return error("Please fix the highlighted fields.", 400, errors)

    # --- Apply changes and record history ---------------------------------
    history_notes = []
    if "priority" in values and values["priority"] != ticket.priority:
        history_notes.append(f"Priority changed from {ticket.priority} to {values['priority']}")
    if "assigned_to" in data and new_assignee != ticket.assignee:
        history_notes.append(f"Assigned to {new_assignee.name}" if new_assignee else "Unassigned")
        ticket.assignee = new_assignee

    for field, value in values.items():
        setattr(ticket, field, value)

    old_status = ticket.status
    if "status" in data and data["status"] != old_status:
        ticket.status = data["status"]
        db.session.add(TicketHistory(
            ticket_id=ticket.id, changed_by=current_user.id,
            old_status=old_status, new_status=ticket.status,
            note="; ".join(history_notes) or None,
        ))
    elif history_notes:
        db.session.add(TicketHistory(
            ticket_id=ticket.id, changed_by=current_user.id,
            old_status=old_status, new_status=old_status, note="; ".join(history_notes),
        ))

    db.session.commit()
    return jsonify({"message": "Ticket updated.", "ticket": ticket.to_dict()})


@tickets_bp.get("/<int:ticket_id>/comments")
@jwt_required()
def list_comments(ticket_id):
    ticket = get_visible_ticket(ticket_id)
    if not ticket:
        return error("Ticket not found.", 404)
    return jsonify({"comments": [c.to_dict() for c in ticket.comments]})


@tickets_bp.post("/<int:ticket_id>/comments")
@jwt_required()
def add_comment(ticket_id):
    ticket = get_visible_ticket(ticket_id)
    if not ticket:
        return error("Ticket not found.", 404)

    data = request.get_json(silent=True) or {}
    message = clean_str(data.get("message"))
    if not message:
        return error("Comment cannot be empty.", 400, {"message": "Comment cannot be empty."})
    if len(message) > 2000:
        return error("Comment is too long.", 400, {"message": "Comment must be at most 2000 characters."})

    comment = Comment(ticket_id=ticket.id, user_id=current_user.id, message=message)
    db.session.add(comment)
    ticket.updated_at = utcnow()  # bump "last activity"
    db.session.commit()
    return jsonify({"message": "Comment added.", "comment": comment.to_dict()}), 201


@tickets_bp.get("/<int:ticket_id>/history")
@jwt_required()
def list_history(ticket_id):
    ticket = get_visible_ticket(ticket_id)
    if not ticket:
        return error("Ticket not found.", 404)
    return jsonify({"history": [h.to_dict() for h in ticket.history]})
