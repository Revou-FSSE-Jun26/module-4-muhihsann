"""The only way routes build JSON responses (BE-03)."""
from flask import jsonify


def success(data, status=200):
    return jsonify({"data": data}), status


def error(message, status, details=None):
    body = {"error": message}
    if details:
        body["details"] = details
    return jsonify(body), status


def deleted(resource_id):
    return success({"id": resource_id, "deleted": True})
