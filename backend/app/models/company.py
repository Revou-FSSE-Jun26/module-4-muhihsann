from app.extensions import db
from app.models.base import BaseModel


class Company(BaseModel):
    """A client a user groups boards under (R27). Owned by the user who created it."""

    __tablename__ = "companies"

    owner_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False, index=True)
    name = db.Column(db.String(100), nullable=False)

    __table_args__ = (
        db.CheckConstraint("length(trim(name)) > 0", name="ck_companies_name_not_blank"),
    )
