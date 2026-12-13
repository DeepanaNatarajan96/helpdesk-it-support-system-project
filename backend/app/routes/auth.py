"""Authentication: register, login, current user, profile update."""
from flask import Blueprint, jsonify, request
from flask_jwt_extended import create_access_token, current_user, jwt_required

from ..extensions import db
from ..models import User
from ..utils.decorators import error
from ..utils.validation import clean_str, validate_email, validate_password

auth_bp = Blueprint("auth", __name__)


@auth_bp.post("/register")
def register():
    """Public self-registration. Always creates an *employee* — roles are set by admins only."""
    data = request.get_json(silent=True) or {}
    name = clean_str(data.get("name"))
    email = clean_str(data.get("email")).lower()
    password = data.get("password")

    errors = {}
    if not name:
        errors["name"] = "Name is required."
    elif len(name) > 120:
        errors["name"] = "Name must be at most 120 characters."
    if not validate_email(email):
        errors["email"] = "Please enter a valid email address."
    password_problem = validate_password(password)
    if password_problem:
        errors["password"] = password_problem
    if errors:
        return error("Please fix the highlighted fields.", 400, errors)

    if User.query.filter_by(email=email).first():
        return error("An account with this email already exists.", 409, {"email": "Email already registered."})

    user = User(name=name, email=email, role="employee")
    user.set_password(password)
    db.session.add(user)
    db.session.commit()

    token = create_access_token(identity=user)
    return jsonify({"message": "Account created.", "token": token, "user": user.to_dict()}), 201


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    email = clean_str(data.get("email")).lower()
    password = data.get("password") or ""

    if not email or not password:
        return error("Email and password are required.", 400)

    user = User.query.filter_by(email=email).first()
    # Same message for "no such user" and "wrong password" so attackers can't probe emails.
    if not user or not user.check_password(password):
        return error("Invalid email or password.", 401)
    if not user.is_active:
        return error("This account has been deactivated. Contact your administrator.", 403)

    token = create_access_token(identity=user)
    return jsonify({"token": token, "user": user.to_dict()})


@auth_bp.get("/me")
@jwt_required()
def me():
    return jsonify({"user": current_user.to_dict()})


@auth_bp.put("/me")
@jwt_required()
def update_me():
    """Update your own name and/or password (password change requires the current password)."""
    data = request.get_json(silent=True) or {}
    errors = {}

    if "name" in data:
        name = clean_str(data.get("name"))
        if not name:
            errors["name"] = "Name is required."
        elif len(name) > 120:
            errors["name"] = "Name must be at most 120 characters."
        else:
            current_user.name = name

    new_password = data.get("new_password")
    if new_password:
        if not current_user.check_password(data.get("current_password") or ""):
            errors["current_password"] = "Current password is incorrect."
        else:
            problem = validate_password(new_password)
            if problem:
                errors["new_password"] = problem
            else:
                current_user.set_password(new_password)

    if errors:
        db.session.rollback()
        return error("Please fix the highlighted fields.", 400, errors)

    db.session.commit()
    return jsonify({"message": "Profile updated.", "user": current_user.to_dict()})
