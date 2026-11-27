# RevoTask Database Guidelines

Scope: SQLAlchemy models, migrations, constraints, indexes, and query shape.
Out of scope: HTTP concerns (see `backend.md`) and UI state (see `frontend.md`).

Every guideline has three parts: **Rule**, **Rationale**, **Example**.
IDs (DB-01, ...) are used by the violation report.

---

## DB-01: UUID primary keys on every table

**Rule:** Every model uses a UUID primary key (`db.String(36)` or `postgresql.UUID(as_uuid=True)`) generated in Python with `uuid.uuid4`. Never use auto-increment integers.

**Rationale:** Integer IDs leak record counts and are guessable in URLs like `/api/cards/12`. I also want the move-card API to validate `column_id` as a UUID, which only works if every ID is one.

**Example:**
```python
import uuid
from app.extensions import db

class Board(BaseModel):
    __tablename__ = "boards"
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
```

---

## DB-02: Shared timestamp and soft-delete columns via a base mixin

**Rule:** Every model inherits `BaseModel`, which provides `created_at`, `updated_at`, and `deleted_at`. `created_at` and `updated_at` are timezone-aware UTC and non-null. `deleted_at` is nullable and `NULL` means the row is active.

**Rationale:** One mixin guarantees no table forgets audit columns. Soft delete lets analytics ("cards completed this week") and notifications keep history after a card is removed.

**Example:**
```python
from datetime import datetime, timezone

def utcnow():
    return datetime.now(timezone.utc)

class BaseModel(db.Model):
    __abstract__ = True
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)
    deleted_at = db.Column(db.DateTime(timezone=True), nullable=True)
```

(DB-01 is satisfied by the `id` on this base class; models do not redeclare it.)

---

## DB-03: Orderable rows use a FLOAT `order` column

**Rule:** `Column` and `Card` define `order = db.Column(db.Float, nullable=False)`. A moved item receives the midpoint between its new neighbours: `(prev + next) / 2`. At the top use `next / 2`. At the bottom use `prev + 1024`. New rows are appended at `max(order) + 1024`, and the first row in an empty column or board gets `1024`.

**Rationale:** Midpoint insertion changes exactly one row per move, so drag-and-drop never rewrites a whole column. Integer positions would need N updates and risk race conditions.

**Example:**
```python
class Card(BaseModel):
    __tablename__ = "cards"
    column_id = db.Column(db.String(36), db.ForeignKey("columns.id"), nullable=False, index=True)
    order = db.Column(db.Float, nullable=False)

# Move between order 1024 and 2048 -> new order = 1536.0
```

---

## DB-04: Rebalance when float gaps collapse

**Rule:** If the gap between two neighbours is smaller than `1e-6`, renumber that column's active rows to `1024, 2048, 3072, ...` in a single transaction before inserting.

**Rationale:** Repeated midpoints eventually exhaust float precision and produce equal orders, which makes position nondeterministic after reload.

**Example:**
```python
def rebalance(column_id):
    rows = (Card.query.filter_by(column_id=column_id, deleted_at=None)
            .order_by(Card.order).all())
    for i, row in enumerate(rows, start=1):
        row.order = i * 1024.0
```

---

## DB-05: Soft-delete filtering is mandatory on reads

**Rule:** Every query on a soft-deletable model filters `deleted_at.is_(None)`. Use the model's `active()` classmethod instead of hand-writing the filter. Hard `DELETE` is only allowed in test teardown. One exception: a check that mirrors a database unique constraint (such as "is this email taken?") queries all rows with `Model.query`, because the constraint covers soft-deleted rows too. Mark the line with a comment that says so.

**Rationale:** A single forgotten filter resurrects deleted cards in the board view. Centralizing it makes the filter hard to forget.

**Example:**
```python
class BaseModel(db.Model):
    @classmethod
    def active(cls):
        return cls.query.filter(cls.deleted_at.is_(None))

cards = Card.active().filter_by(column_id=column_id).order_by(Card.order).all()
```

---

## DB-06: Soft delete cascades explicitly in the service layer, not with `ON DELETE CASCADE`

**Rule:** Foreign keys use `ondelete="RESTRICT"` (the default behaviour). Deleting a board or column sets `deleted_at` on children inside one transaction. Do not rely on database-level cascades.

**Rationale:** Soft delete never issues a SQL `DELETE`, so DB cascades never fire. Explicit cascading keeps behaviour identical in SQLite tests and PostgreSQL production.

**Example:**
```python
def soft_delete_column(column):
    now = utcnow()
    column.deleted_at = now
    Card.query.filter_by(column_id=column.id, deleted_at=None).update({"deleted_at": now})
    db.session.commit()
```

---

## DB-07: Index every foreign key and every filtered or sorted column

**Rule:** Add `index=True` to all foreign keys and to columns used in `WHERE` or `ORDER BY`: `cards.column_id`, `cards.assignee_id`, `comments.card_id`, `notifications.user_id`, `notifications.is_read`, and `users.email` (unique).

**Rationale:** Board detail, My Tasks, notification polling (every 30 s per user), and analytics all filter on these columns. PostgreSQL does not index foreign keys automatically.

**Example:**
```python
assignee_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=True, index=True)
```

---

## DB-08: Constraints live in the schema, not only in application code

**Rule:** Declare `nullable=False`, `unique=True`, and `CheckConstraint` in the model for every invariant the database can express. Examples: unique email, `order > 0`, non-empty names, bounded lengths with `db.String(n)`.

**Rationale:** Marshmallow validation can be bypassed by scripts, seeds, or a second code path. The database is the last line of defence.

**Example:**
```python
email = db.Column(db.String(255), nullable=False, unique=True, index=True)
__table_args__ = (db.CheckConstraint("\"order\" > 0", name="ck_cards_order_positive"),)
```

---

## DB-09: Passwords are stored only as hashes

**Rule:** `User.password_hash` is the only password column. It is written with `werkzeug.security.generate_password_hash`. No model, query, or `to_dict()` returns it.

**Rationale:** A leaked database must not reveal credentials. Keeping the column name explicit prevents anyone from storing plaintext in a column called `password`.

**Example:**
```python
password_hash = db.Column(db.String(255), nullable=False)

def set_password(self, raw):
    self.password_hash = generate_password_hash(raw)
```

---

## DB-10: Every schema change is a reviewed Flask-Migrate migration

**Rule:** Change models, then run `flask db migrate -m "<verb> <noun>"`, then read the generated file, then run `flask db upgrade`. Never edit the database by hand, never use `db.create_all()` outside tests, and never edit a migration that has already been committed. Add a new one instead.

**Rationale:** Every deploy runs `flask db upgrade` before the server starts. Autogenerated migrations can miss renames or drop columns, so they need a human read-through.

**Example:**
```bash
flask db migrate -m "add deleted_at to cards"
# review migrations/versions/xxxx_add_deleted_at_to_cards.py
flask db upgrade
```

---

## DB-11: Aggregations use SQLAlchemy joins and `group_by`, never Python loops

**Rule:** Counts and rollups (cards per column, completed this week, member activity) are written as a single joined query with `func.count` and `group_by`. Do not load rows and count them in Python.

**Rationale:** Looping over ORM objects causes N+1 queries and slows analytics as boards grow. I want the database to do the counting, so the service layer stays small and fast.

**Example:**
```python
rows = (db.session.query(BoardColumn.id, BoardColumn.name, func.count(Card.id))
        .outerjoin(Card, and_(Card.column_id == BoardColumn.id, Card.deleted_at.is_(None)))
        .filter(BoardColumn.board_id == board_id, BoardColumn.deleted_at.is_(None))
        .group_by(BoardColumn.id, BoardColumn.name)
        .all())
```

---

## DB-12: Eager-load nested data for the board view

**Rule:** Loading a board with columns and cards uses `selectinload` in one query path. The eager load also applies the DB-05 soft-delete filter to the children with `with_loader_criteria`, and the relationships declare `order_by=<Model>.order`. Never trigger lazy loading inside a loop or inside serialization.

**Rationale:** `GET /api/boards/<id>` returns a nested tree. Lazy loading would issue one query per column and per card. A plain `selectinload` ignores `active()`, so without the loader criteria, deleted columns and cards would come back in the board view.

**Example:**
```python
board = (Board.active()
         .options(
             selectinload(Board.columns).selectinload(BoardColumn.cards),
             with_loader_criteria(BoardColumn, BoardColumn.deleted_at.is_(None)),
             with_loader_criteria(Card, Card.deleted_at.is_(None)),
         )
         .filter_by(id=board_id).first())
# 3 queries total (board, columns, cards), regardless of card count
```

---

## DB-13: Test and production databases share the same types

**Rule:** Models use only types that behave the same on SQLite (tests) and PostgreSQL (production). No PostgreSQL-only types or functions in models. `DATABASE_URL` is the only thing that changes between environments. Production URLs use `?sslmode=require`.

**Rationale:** pytest runs on in-memory SQLite for speed. Divergent types cause "passes locally, fails in production" bugs.

**Example:**
```python
# config.py
SQLALCHEMY_DATABASE_URI = os.environ["DATABASE_URL"]            # PostgreSQL in production
# tests/conftest.py
SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
```

---

## DB-14: Per-board sequence numbers come from an atomic counter

**Rule:** A per-board counter, such as the card number in `WEB-145`, lives in a column on the board (`boards.card_seq`). Take the next value with one atomic `UPDATE boards SET card_seq = card_seq + 1 WHERE id = :id` and read it back, inside the same transaction that inserts the card. Never compute `max(number) + 1`.

**Rationale:** With `max + 1`, two cards created at the same moment get the same number. In PostgreSQL the `UPDATE` locks the board row until the transaction ends, so cards on one board are numbered in order. Numbers are never reused after a card is deleted, so an old code always points to the same card.

**Example:**
```python
db.session.execute(
    update(Board).where(Board.id == board_id).values(card_seq=Board.card_seq + 1)
)
number = db.session.execute(select(Board.card_seq).where(Board.id == board_id)).scalar_one()
card = Card(column_id=column.id, number=number, title=data["title"], ...)
```
