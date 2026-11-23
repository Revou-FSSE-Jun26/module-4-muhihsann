"""Shared base for every model: UUID id, timestamps, soft delete (DB-01, DB-02, DB-05)."""
import uuid
from datetime import datetime, timezone

from app.extensions import db


def utcnow():
    return datetime.now(timezone.utc)


def new_uuid():
    return str(uuid.uuid4())


class BaseModel(db.Model):
    __abstract__ = True

    id = db.Column(db.String(36), primary_key=True, default=new_uuid)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)
    deleted_at = db.Column(db.DateTime(timezone=True), nullable=True)

    @classmethod
    def active(cls):
        """Query only rows that are not soft-deleted. Use this instead of `cls.query`."""
        return cls.query.filter(cls.deleted_at.is_(None))

    def soft_delete(self, when=None):
        self.deleted_at = when or utcnow()
