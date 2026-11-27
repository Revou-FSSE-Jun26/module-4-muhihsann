from flask import Blueprint

companies_bp = Blueprint("companies", __name__)

from app.blueprints.companies import routes  # noqa: E402,F401
