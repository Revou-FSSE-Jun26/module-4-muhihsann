"""Notification routes (BE-02, BE-08)."""
from flask import request
from flask_jwt_extended import jwt_required

from app.blueprints.notifications import notifications_bp
from app.blueprints.notifications import service as notification_service
from app.blueprints.notifications.schema import (
    NotificationPageSchema,
    NotificationQuerySchema,
    NotificationSchema,
)
from app.utils.auth import current_user_id
from app.utils.responses import success


@notifications_bp.get("/notifications")
@jwt_required()
def list_notifications():
    query = NotificationQuerySchema().load(request.args.to_dict())
    result = notification_service.list_notifications(current_user_id(), query["page"], query["per_page"])
    return success(NotificationPageSchema().dump(result))


@notifications_bp.patch("/notifications/<notification_id>/read")
@jwt_required()
def mark_read(notification_id):
    notification = notification_service.mark_read(notification_id, current_user_id())
    return success(NotificationSchema().dump(notification))
