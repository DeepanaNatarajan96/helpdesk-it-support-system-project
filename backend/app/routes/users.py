"""User management. Listing agents is for admins/agents; everything else is admin-only."""
from flask import Blueprint, jsonify, request
from flask_jwt_extended import current_user
from sqlalchemy import func

from ..extensions import db
from ..models import ROLES, Ticket, User
from ..utils.decorators import error, roles_required
from ..utils.validation import clean_str, validate_email, validate_password

users_bp = Blueprint("users", __name__)

UNRESOLVED = ("Open", "In Progress")


def open_ticket_counts():
    """{user_id: number of unresolved tickets assigned to them}."""
    rows = (
        db.session.query(Ticket.assigned_to, func.count(Ticket.id))
        .filter(Ticket.assigned_to.isnot(None), Ticket.status.in_(UNRESOLVED))
        .group_by(Ticket.assigned_to)
        .all()
    )
    return dict(rows)


@users_bp.get("/agents")
@roles_required("admin", "agent")
def list_agents():
    """Active agents and admins that tickets can be assigned to, with their current workload."""
    counts = open_ticket_counts()
    agents = (
        User.query.filter(User.role.in_(("agent", "admin")), User.is_active.is_(True))
        .order_by(User.name)
        .all()
    )
    return jsonify({"agents": [{**a.to_summary(), "open_tickets": counts.get(a.id, 0)} for a in agents]})


@users_bp.get("")
@roles_required("admin")
def list_users():
    """All users. Optional ?role=employee|agent|admin and ?q=search."""
    query = User.query
    role = request.args.get("role")
    if role:
        if role not in ROLES:
            return error("Invalid role filter.", 400)
        query = query.filter(User.role == role)
    q = clean_str(request.args.get("q"))
    if q:
        query = query.filter(User.name.ilike(f"%{q}%") | User.email.ilike(f"%{q}%"))

    created = dict(
        db.session.query(Ticket.created_by, func.count(Ticket.id)).group_by(Ticket.created_by).all()
    )
    assigned = open_ticket_counts()
    users = query.order_by(User.created_at.desc()).all()
    return jsonify({"users": [
        {**u.to_dict(), "tickets_created": created.get(u.id, 0), "open_assigned": assigned.get(u.id, 0)}
        for u in users
    ]})


@users_bp.post("")
@roles_required("admin")
def create_user():
    """Admins create accounts with any role (e.g. new support agents)."""
    data = request.get_json(silent=True) or {}
    name = clean_str(data.get("name"))
    email = clean_str(data.get("email")).lower()
    password = data.get("password")
    role = data.get("role", "employee")

    errors = {}
    if not name:
        errors["name"] = "Name is required."
    if not validate_email(email):
        errors["email"] = "Please enter a valid email address."
    problem = validate_password(password)
    if problem:
        errors["password"] = problem
    if role not in ROLES:
        errors["role"] = f"Role must be one of: {', '.join(ROLES)}."
    if errors:
        return error("Please fix the highlighted fields.", 400, errors)
    if User.query.filter_by(email=email).first():
        return error("An account with this email already exists.", 409, {"email": "Email already registered."})

    user = User(name=name, email=email, role=role)
    user.set_password(password)
    db.session.add(user)
    db.session.commit()
    return jsonify({"message": "User created.", "user": user.to_dict()}), 201


@users_bp.put("/<int:user_id>")
@roles_required("admin")
def update_user(user_id):
    """Change a user's name, role or active flag."""
    user = db.session.get(User, user_id)
    if not user:
        return error("User not found.", 404)

    data = request.get_json(silent=True) or {}
    errors = {}

    if "name" in data:
        name = clean_str(data.get("name"))
        if not name:
            errors["name"] = "Name is required."
        else:
            user.name = name

    if "role" in data:
        if data["role"] not in ROLES:
            errors["role"] = f"Role must be one of: {', '.join(ROLES)}."
        elif user.id == current_user.id and data["role"] != "admin":
            errors["role"] = "You cannot remove your own admin role."
        else:
            user.role = data["role"]

    if "is_active" in data:
        if not isinstance(data["is_active"], bool):
            errors["is_active"] = "is_active must be true or false."
        elif user.id == current_user.id and data["is_active"] is False:
            errors["is_active"] = "You cannot deactivate your own account."
        else:
            user.is_active = data["is_active"]

    if errors:
        db.session.rollback()
        return error("Please fix the highlighted fields.", 400, errors)

    # Someone who is no longer an active agent/admin can't keep unresolved assignments.
    if user.role == "employee" or not user.is_active:
        Ticket.query.filter(Ticket.assigned_to == user.id, Ticket.status.in_(UNRESOLVED)).update(
            {Ticket.assigned_to: None}, synchronize_session=False
        )

    db.session.commit()
    return jsonify({"message": "User updated.", "user": user.to_dict()})
