"""GET /api/health: public liveness check (R16.1)."""
from flask import Blueprint

from app.utils.responses import success

health_bp = Blueprint("health", __name__)


@health_bp.get("/health")
def health():
    return success({"status": "ok"})
