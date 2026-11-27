"""Application factory (BE-14)."""
import os

from flask import Flask

from app.errors import register_error_handlers, register_jwt_handlers
from app.extensions import cors, db, jwt, migrate
from config import load_config


def _blueprints():
    # Imported here, not at module level, so blueprints can import models without a cycle.
    from app.blueprints.activity import activity_bp
    from app.blueprints.analytics import analytics_bp
    from app.blueprints.auth import auth_bp
    from app.blueprints.boards import boards_bp
    from app.blueprints.cards import cards_bp
    from app.blueprints.columns import columns_bp
    from app.blueprints.comments import comments_bp
    from app.blueprints.companies import companies_bp
    from app.blueprints.notes import notes_bp
    from app.blueprints.notifications import notifications_bp
    from app.blueprints.search import search_bp
    from app.blueprints.users import users_bp
    from app.health import health_bp

    return [health_bp, auth_bp, users_bp, boards_bp, columns_bp, cards_bp, comments_bp,
            notifications_bp, analytics_bp, activity_bp, notes_bp, companies_bp, search_bp]


def create_app(config_name=None):
    app = Flask(__name__)
    app.config.update(load_config(config_name or os.environ.get("FLASK_ENV", "development")))
    app.json.sort_keys = False

    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)
    cors.init_app(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}})

    from app import models  # noqa: F401  (registers models with SQLAlchemy and Alembic)

    register_error_handlers(app)
    register_jwt_handlers()

    for blueprint in _blueprints():
        app.register_blueprint(blueprint, url_prefix="/api")

    return app
