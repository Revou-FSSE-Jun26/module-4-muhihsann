"""Companies (R27). A company belongs to the user who created it."""
from app.errors import BadRequestError, ForbiddenError, NotFoundError
from app.extensions import db
from app.models import Board, BoardMember, Company


def _visible_boards(company_ids, user_id):
    """{company_id: [board]} for active boards linked to these companies that the user belongs to."""
    if not company_ids:
        return {}
    boards = (Board.active()
              .join(BoardMember, BoardMember.board_id == Board.id)
              .filter(Board.company_id.in_(company_ids),
                      BoardMember.user_id == user_id,
                      BoardMember.deleted_at.is_(None))
              .order_by(Board.name)
              .all())
    grouped = {cid: [] for cid in company_ids}
    for board in boards:
        grouped[board.company_id].append(board)
    return grouped


def list_companies(user_id):
    """[(company, [boards])] for the user's companies, by name (R27.2). Two queries."""
    companies = Company.active().filter_by(owner_id=user_id).order_by(Company.name).all()
    boards = _visible_boards([c.id for c in companies], user_id)
    return [(c, boards[c.id]) for c in companies]


def create_company(user_id, name):
    company = Company(owner_id=user_id, name=name)
    db.session.add(company)
    db.session.commit()
    return company


def _own_company(company_id, user_id):
    company = Company.active().filter_by(id=company_id).first()
    if company is None:
        raise NotFoundError("Company not found")
    if company.owner_id != user_id:
        raise ForbiddenError("Only the owner can change this company")
    return company


def rename_company(company_id, user_id, name):
    company = _own_company(company_id, user_id)
    company.name = name
    db.session.commit()
    return company, _visible_boards([company.id], user_id)[company.id]


def delete_company(company_id, user_id):
    """Soft-delete the company and unlink its boards in one transaction (R27.3, DB-06)."""
    company = _own_company(company_id, user_id)
    (Board.active()
        .filter(Board.company_id == company.id)
        .update({Board.company_id: None}, synchronize_session=False))
    company.soft_delete()
    db.session.commit()
    return company.id


def resolve_company_for_board(company_id, user_id):
    """Check a company_id sent to PATCH /api/boards/<id> (R27.4). None unlinks."""
    if company_id is None:
        return None
    company = Company.active().filter_by(id=str(company_id)).first()
    if company is None or company.owner_id != user_id:
        raise BadRequestError("You can only link a board to one of your companies",
                              {"company_id": ["Not one of your companies."]})
    return company.id
