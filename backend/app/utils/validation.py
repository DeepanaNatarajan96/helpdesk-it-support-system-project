"""Small input-validation helpers (kept dependency-free on purpose)."""
import re

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def clean_str(value):
    """Return a stripped string, or "" for None / non-strings."""
    return value.strip() if isinstance(value, str) else ""


def validate_email(email):
    return bool(EMAIL_RE.match(email)) and len(email) <= 255


def validate_password(password):
    """Return an error message, or None if the password is acceptable."""
    if not isinstance(password, str) or len(password) < 8:
        return "Password must be at least 8 characters long."
    if len(password) > 128:
        return "Password must be at most 128 characters long."
    if not re.search(r"[A-Za-z]", password) or not re.search(r"\d", password):
        return "Password must contain at least one letter and one number."
    return None
