"""Global search route (BE-02, BE-08)."""
from flask import request
from flask_jwt_extended import jwt_required

from app.blueprints.search import search_bp
from app.blueprints.search import service as search_service
from app.blueprints.search.schema import SearchQuerySchema, SearchResultSchema
from app.utils.auth import current_user_id
from app.utils.responses import success


@search_bp.get("/search")
@jwt_required()
def search():
    query = SearchQuerySchema().load(request.args.to_dict())
    return success(SearchResultSchema().dump(search_service.search(current_user_id(), query["q"])))
