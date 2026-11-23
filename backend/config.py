"""Configuration for each environment. All secrets come from the environment (BE-12)."""
import os
from datetime import timedelta

from dotenv import load_dotenv

load_dotenv()


def _require(name):
    value = os.environ.get(name)
    if not value:
        raise RuntimeError(f"Missing required environment variable: {name}")
    return value


def _database_url(production):
    url = _require("DATABASE_URL")
    # Railway gives "postgres://" or "postgresql://". SQLAlchemy needs the driver named
    # explicitly for psycopg 3, which is the driver with wheels for current Python versions.
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            url = "postgresql+psycopg://" + url[len(prefix):]
            break
    if production and url.startswith("postgresql") and "sslmode=" not in url:
        sslmode = os.environ.get("DATABASE_SSLMODE", "require")
        url += ("&" if "?" in url else "?") + f"sslmode={sslmode}"
    return url


def _cors_origins():
    raw = os.environ.get("CORS_ORIGINS", "")
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


def _base():
    return {
        "SQLALCHEMY_TRACK_MODIFICATIONS": False,
        "JWT_ACCESS_TOKEN_EXPIRES": timedelta(hours=24),
        "JSON_SORT_KEYS": False,
    }


def load_config(name):
    """Build the config dict for `name` ("development", "production", or "testing")."""
    config = _base()
    if name == "testing":
        # Test-only values. They never reach a deployed environment.
        config.update(
            TESTING=True,
            SECRET_KEY="test-secret-key",
            JWT_SECRET_KEY="test-jwt-secret-key-at-least-32-bytes",
            SQLALCHEMY_DATABASE_URI="sqlite://",
            CORS_ORIGINS=["http://localhost:3000"],
        )
        return config

    production = name == "production"
    config.update(
        DEBUG=not production,
        SECRET_KEY=_require("SECRET_KEY"),
        JWT_SECRET_KEY=_require("JWT_SECRET_KEY"),
        SQLALCHEMY_DATABASE_URI=_database_url(production),
        SQLALCHEMY_ENGINE_OPTIONS={"pool_pre_ping": True},
        CORS_ORIGINS=_cors_origins(),
    )
    return config
