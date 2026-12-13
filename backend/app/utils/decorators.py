"""Reusable helpers for authorization and consistent JSON errors."""
from functools import wraps

from flask import jsonify
from flask_jwt_extended import current_user, verify_jwt_in_request


def error(message, status=400, details=None):
    """Every error response has the same shape: {"error": "...", "details": {...}}."""
    body = {"error": message}
    if details:
        body["details"] = details
    return jsonify(body), status


def roles_required(*roles):
    """Require a valid JWT AND one of the given roles.

    Usage:
        @roles_required("admin")
        @roles_required("admin", "agent")
    """
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            verify_jwt_in_request()
            if current_user.role not in roles:
                return error("You do not have permission to perform this action.", 403)
            return fn(*args, **kwargs)
        return wrapper
    return decorator
