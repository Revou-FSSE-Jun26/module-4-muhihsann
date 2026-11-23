"""Typed service exceptions and the one place they become HTTP responses (BE-04, BE-05)."""
import logging

from marshmallow import ValidationError as SchemaValidationError
from werkzeug.exceptions import HTTPException

from app.extensions import jwt
from app.utils.responses import error

logger = logging.getLogger(__name__)


class AppError(Exception):
    status = 500

    def __init__(self, message, details=None):
        super().__init__(message)
        self.message = message
        self.details = details


class BadRequestError(AppError):
    status = 400


class UnauthorizedError(AppError):
    status = 401


class ForbiddenError(AppError):
    status = 403


class NotFoundError(AppError):
    status = 404


class ConflictError(AppError):
    status = 409


def register_error_handlers(app):
    @app.errorhandler(AppError)
    def handle_app_error(e):
        return error(e.message, e.status, e.details)

    @app.errorhandler(SchemaValidationError)
    def handle_schema_error(e):
        return error("Invalid request data", 400, e.normalized_messages())

    @app.errorhandler(HTTPException)
    def handle_http_error(e):
        # Covers 404 for unknown URLs, 405 for wrong methods, and 400 for malformed JSON.
        return error(e.description or e.name, e.code)

    @app.errorhandler(Exception)
    def handle_unexpected(e):
        logger.exception("Unhandled error")
        return error("Internal server error", 500)


def register_jwt_handlers():
    @jwt.unauthorized_loader
    def missing_token(reason):
        return error("Authentication required", 401)

    @jwt.invalid_token_loader
    def invalid_token(reason):
        return error("Invalid token", 401)

    @jwt.expired_token_loader
    def expired_token(jwt_header, jwt_payload):
        return error("Token has expired", 401)
