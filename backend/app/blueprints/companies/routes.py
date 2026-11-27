"""Company routes (BE-02, BE-08)."""
from flask import request
from flask_jwt_extended import jwt_required

from app.blueprints.companies import companies_bp
from app.blueprints.companies import service as company_service
from app.blueprints.companies.schema import CompanyNameSchema, CompanySchema
from app.utils.auth import current_user_id
from app.utils.responses import deleted, success


def _body():
    return request.get_json(silent=True) or {}


def _company_out(company, boards):
    return CompanySchema().dump(
        {"id": company.id, "name": company.name, "created_at": company.created_at, "boards": boards})


@companies_bp.get("/companies")
@jwt_required()
def list_companies():
    rows = company_service.list_companies(current_user_id())
    return success([_company_out(company, boards) for company, boards in rows])


@companies_bp.post("/companies")
@jwt_required()
def create_company():
    data = CompanyNameSchema().load(_body())
    company = company_service.create_company(current_user_id(), data["name"])
    return success(_company_out(company, []), 201)


@companies_bp.patch("/companies/<company_id>")
@jwt_required()
def rename_company(company_id):
    data = CompanyNameSchema().load(_body())
    company, boards = company_service.rename_company(company_id, current_user_id(), data["name"])
    return success(_company_out(company, boards))


@companies_bp.delete("/companies/<company_id>")
@jwt_required()
def delete_company(company_id):
    return deleted(company_service.delete_company(company_id, current_user_id()))
