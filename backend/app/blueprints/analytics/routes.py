"""Analytics route (BE-02, BE-08)."""
from flask_jwt_extended import jwt_required

from app.blueprints.analytics import analytics_bp
from app.blueprints.analytics import service as analytics_service
from app.blueprints.analytics.schema import AnalyticsSchema
from app.utils.auth import current_user_id
from app.utils.responses import success


@analytics_bp.get("/boards/<board_id>/analytics")
@jwt_required()
def board_analytics(board_id):
    result = analytics_service.get_board_analytics(board_id, current_user_id())
    return success(AnalyticsSchema().dump(result))
