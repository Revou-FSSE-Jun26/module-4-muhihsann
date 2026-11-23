"""Application factory (BE-14)."""
import os

from flask import Flask

from app.errors import register_error_handlers, register_jwt_handlers
from app.extensions import cors, db, jwt, migrate
from config import load_config

# Each feature blueprint is appended here as it is built (tasks 6-14).
BLUEPRINTS = []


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

    for blueprint in BLUEPRINTS:
        app.register_blueprint(blueprint, url_prefix="/api")

    return app
