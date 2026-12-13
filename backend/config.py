"""Application configuration, read from environment variables (.env locally, Render dashboard in production)."""
import os
from datetime import timedelta

from dotenv import load_dotenv

load_dotenv()


def normalize_database_url(url: str) -> str:
    """Make any PostgreSQL URL work with SQLAlchemy + the psycopg (v3) driver.

    Render (and Heroku) hand out URLs starting with "postgres://", which
    SQLAlchemy no longer accepts. We rewrite it to "postgresql+psycopg://".
    """
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://"):]
    if url.startswith("postgresql://"):
        url = "postgresql+psycopg://" + url[len("postgresql://"):]
    return url


class Config:
    SQLALCHEMY_DATABASE_URI = normalize_database_url(os.getenv("DATABASE_URL", ""))
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    # Reconnect cleanly if the database closed an idle connection (common on hosted DBs).
    SQLALCHEMY_ENGINE_OPTIONS = {"pool_pre_ping": True}

    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=int(os.getenv("JWT_EXPIRES_HOURS", "12")))

    # Comma-separated list of allowed origins, e.g. "http://localhost:5173,https://helpdesk.onrender.com"
    FRONTEND_URLS = [
        o.strip().rstrip("/")
        for o in os.getenv("FRONTEND_URL", "http://localhost:5173").split(",")
        if o.strip()
    ]



class TestConfig(Config):
    """Used by pytest: an in-memory SQLite database, so tests never touch real data."""
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SQLALCHEMY_ENGINE_OPTIONS = {}
    JWT_SECRET_KEY = "test-secret-key-that-is-long-enough-for-hs256"
    BCRYPT_LOG_ROUNDS = 4  # faster hashing in tests
