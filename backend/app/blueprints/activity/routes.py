"""Activity feed route (BE-02, BE-08)."""
from flask import request
from flask_jwt_extended import jwt_required

from app.blueprints.activity import activity_bp
from app.blueprints.activity import service as activity_service
from app.blueprints.activity.schema import ActivityPageSchema, ActivityQuerySchema
from app.utils.auth import current_user_id
from app.utils.responses import success


@activity_bp.get("/activity")
@jwt_required()
def list_activity():
    query = ActivityQuerySchema().load(request.args.to_dict())
    result = activity_service.list_activity(current_user_id(), query["page"], query["per_page"])
    return success(ActivityPageSchema().dump(result))
