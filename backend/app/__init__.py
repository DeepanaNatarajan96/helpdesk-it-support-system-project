"""Application factory: builds and configures the Flask app."""
import click
from flask import Flask, jsonify
from werkzeug.exceptions import HTTPException

from config import Config

from .extensions import bcrypt, cors, db, jwt, migrate


def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)
    app.json.sort_keys = False  # keep JSON keys in the order we wrote them

    # Fail fast with a clear message instead of a confusing crash later.
    if not app.config["SQLALCHEMY_DATABASE_URI"]:
        raise RuntimeError("DATABASE_URL is not set. Copy backend/.env.example to backend/.env and fill it in.")
    if len(app.config["JWT_SECRET_KEY"]) < 32:
        raise RuntimeError(
            "JWT_SECRET_KEY is missing or too short (min 32 characters). "
            'Generate one with: python -c "import secrets; print(secrets.token_hex(32))"'
        )

    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)
    bcrypt.init_app(app)
    # Only the configured frontend origin(s) may call /api/* from a browser.
    cors.init_app(app, resources={r"/api/*": {"origins": app.config["FRONTEND_URLS"]}})

    from . import models  # noqa: F401  (registers models with SQLAlchemy / Flask-Migrate)

    register_jwt_callbacks()
    register_blueprints(app)
    register_error_handlers(app)
    register_cli(app)

    @app.get("/api/health")
    def health():
        # Also checks the database connection, which is handy on Render.
        try:
            db.session.execute(db.text("SELECT 1"))
            return jsonify({"status": "ok", "database": "ok"})
        except Exception:  # pragma: no cover - only when the DB is down
            return jsonify({"status": "degraded", "database": "unreachable"}), 503

    return app


def register_blueprints(app):
    from .routes.auth import auth_bp
    from .routes.dashboard import dashboard_bp
    from .routes.tickets import tickets_bp
    from .routes.users import users_bp

    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(tickets_bp, url_prefix="/api/tickets")
    app.register_blueprint(users_bp, url_prefix="/api/users")
    app.register_blueprint(dashboard_bp, url_prefix="/api/dashboard")


def register_jwt_callbacks():
    from .models import User

    # The token stores the user id as a string ("sub" claim must be a string).
    @jwt.user_identity_loader
    def user_identity(user):
        return str(user.id) if isinstance(user, User) else str(user)

    # Loads the User for every protected request -> available as `current_user`.
    # Returning None (deleted or deactivated user) rejects the request with 401.
    @jwt.user_lookup_loader
    def user_lookup(_header, data):
        user = db.session.get(User, int(data["sub"]))
        return user if user and user.is_active else None

    @jwt.user_lookup_error_loader
    def user_lookup_error(_header, _data):
        return jsonify({"error": "Your account is no longer active. Please sign in again."}), 401

    @jwt.expired_token_loader
    def expired(_header, _data):
        return jsonify({"error": "Your session has expired. Please sign in again."}), 401

    @jwt.invalid_token_loader
    def invalid(reason):
        return jsonify({"error": "Invalid authentication token.", "details": {"reason": reason}}), 401

    @jwt.unauthorized_loader
    def missing(reason):
        return jsonify({"error": "Authentication required.", "details": {"reason": reason}}), 401


def register_error_handlers(app):
    @app.errorhandler(HTTPException)
    def http_error(exc):
        # e.g. 404 for unknown URLs, 405 for wrong method, 400 for malformed JSON
        return jsonify({"error": exc.description or exc.name}), exc.code

    @app.errorhandler(Exception)
    def unexpected(exc):
        app.logger.exception("Unhandled error: %s", exc)
        db.session.rollback()
        return jsonify({"error": "An unexpected server error occurred."}), 500


def register_cli(app):
    """Admin-only setup commands run from a terminal, never from the public API."""
    from .models import User
    from .seed import seed_demo_data
    from .utils.validation import validate_email, validate_password

    @app.cli.command("create-admin")
    @click.option("--name", prompt="Admin name")
    @click.option("--email", prompt="Admin email")
    @click.option("--password", prompt=True, hide_input=True, confirmation_prompt=True)
    def create_admin(name, email, password):
        """Create an admin account (or promote an existing account to admin)."""
        email = email.strip().lower()
        if not validate_email(email):
            raise click.ClickException("That email address is not valid.")
        problem = validate_password(password)
        if problem:
            raise click.ClickException(problem)

        user = User.query.filter_by(email=email).first()
        if user:
            user.role = "admin"
            user.is_active = True
            user.set_password(password)
            click.echo(f"Existing user {email} is now an admin (password updated).")
        else:
            user = User(name=name.strip(), email=email, role="admin")
            user.set_password(password)
            db.session.add(user)
            click.echo(f"Admin {email} created.")
        db.session.commit()

    @app.cli.command("seed-demo")
    @click.option("--yes", is_flag=True, help="Skip the confirmation prompt.")
    def seed_demo(yes):
        """Insert demo users and tickets (for local testing only)."""
        if not yes:
            click.confirm("This adds demo users and tickets to the database. Continue?", abort=True)
        created = seed_demo_data()
        if created:
            click.echo("Demo data created. All demo accounts use the password: Password123")
            click.echo("  admin@helpdesk.local / agent@helpdesk.local / agent2@helpdesk.local / employee@helpdesk.local / employee2@helpdesk.local")
        else:
            click.echo("Demo data already exists - nothing was changed.")
