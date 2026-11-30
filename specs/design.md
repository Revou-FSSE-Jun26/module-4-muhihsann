# RevoTask: Design

This document describes how RevoTask meets `requirements.md`. Section 9 maps every acceptance criterion to the Flask route or Next.js page that implements it. Guideline IDs (BE-xx, DB-xx, FE-xx) point to the rule in `/guidelines` that a decision follows.

---

## 1. Architecture

```mermaid
flowchart LR
    subgraph Vercel
        SC[Server Components<br/>Dashboard, Board Detail, My Tasks]
        CC[Client Components<br/>forms, CardDetailModal, KanbanBoard, NotificationBell]
        MW[proxy.ts<br/>auth redirect]
    end
    subgraph Render and Supabase
        API[Flask API<br/>Gunicorn]
        DB[(PostgreSQL)]
    end
    Browser -->|HTTPS| MW --> SC
    Browser --> CC
    SC -->|API_BASE_URL + Bearer token from cookie| API
    CC -->|NEXT_PUBLIC_API_BASE_URL + Bearer token| API
    API -->|SQLAlchemy, sslmode=require| DB
```

- The frontend and the API are separate deployments on separate domains. The API allows the Vercel origin through a CORS allow-list (BE-13).
- The API is stateless. Each request carries `Authorization: Bearer <JWT>` (BE-08).
- Server Components fetch on the server with the token read from a cookie. Client Components fetch from the browser with the token from `AuthContext` (FE-02, FE-03).

---

## 2. Repository layout

```
RevoTask/
├── specs/                     requirements, design, tasks, CHANGELOG, project brief
├── guidelines/                frontend.md, backend.md, database.md
├── .kiro/steering/            steering files that load /guidelines into Kiro
├── backend/                   Flask API (Render root directory)
│   ├── app/
│   │   ├── __init__.py        create_app() factory (BE-14)
│   │   ├── extensions.py      db, migrate, jwt
│   │   ├── errors.py          BadRequestError, NotFoundError, ForbiddenError, ConflictError + handlers (BE-05)
│   │   ├── health.py          GET /api/health
│   │   ├── utils/
│   │   │   ├── responses.py   success(), error() (BE-03)
│   │   │   └── permissions.py require_member(), require_admin() (BE-09)
│   │   ├── models/            base.py, user.py, board.py, column.py, card.py, comment.py, notification.py
│   │   └── blueprints/
│   │       ├── auth/          __init__.py, routes.py, service.py, schema.py
│   │       ├── boards/        (same four files; also holds the member routes)
│   │       ├── columns/
│   │       ├── cards/
│   │       ├── comments/
│   │       ├── notifications/
│   │       ├── analytics/
│   │       └── users/
│   ├── migrations/            Flask-Migrate (DB-10)
│   ├── tests/                 conftest.py, test_<blueprint>.py
│   ├── config.py
│   ├── requirements.txt
│   ├── Procfile
│   └── .env.example
└── frontend/                  Next.js app (Vercel root directory)
    ├── app/                   routes (see section 6): (app)/ holds the signed-in pages and their shell layout;
    │                          login/, register/, logout/route.ts (clears the session cookies), not-found.tsx
    ├── components/
    │   ├── shared/            BaseButton, BaseBadge, BaseModal, IconTile, TextField, TextAreaField, SelectField, IconButton, MenuItem, Dropdown, Avatar, ConfirmDialog, FormAlert, TextButton, TileButton
    │   ├── auth/              AuthShell, LoginForm, RegisterForm, SlowServerNotice
    │   ├── dashboard/         StatCards
    │   ├── layout/            AppShell, Sidebar, Header, NotificationBell, AppToaster, PagePanel, SearchPalette
    │   ├── profile/           ProfileForm
    │   ├── settings/          PasswordForm
    │   ├── boards/            BoardGrid, CreateBoardForm, BoardPicker, KanbanBoard, KanbanColumn, BoardToolbar, ColumnMenu, ColumnNameForm, BoardHeader, BoardSettingsForm, AnalyticsPanel, MembersPanel, BoardViewTabs, TimelineView
    │   ├── cards/             CardItem, DragGhost, AddCardForm, CardDetailModal, TimeLog
    │   ├── calendar/          MonthCalendar
    │   ├── notes/             NotesView, NoteForm
    │   ├── companies/         CompaniesView
    │   └── comments/          CommentList, CommentItem, CommentForm
    ├── context/               AuthContext.tsx, ShellContext.tsx (opens the shared create-board form)
    ├── hooks/                 useDragAndDrop, useNotifications, useErrorHandler, useDebounce, usePrefersReducedMotion, useSlowRequest, useDismiss, useFlip
    ├── lib/                   apiClient.ts, errors.ts, toast.ts, auth.ts, serverAuth.ts, ordering.ts, theme.ts, cn.ts, permissions.ts, validation.ts, navigation.ts, lastBoard.ts, activity.ts, time.ts, format.ts, board.ts, calendar.ts
    ├── types/                 index.ts (every API response type: Board, Column, Card, Comment, Notification, User, ...)
    ├── app/globals.css        Tailwind 4 entry and the Iris @theme tokens
    ├── proxy.ts               auth redirects (Next.js 16 name for middleware)
    ├── __tests__/             React Testing Library
    ├── e2e/                   Playwright specs
    ├── playwright.config.ts
    └── .env.example
```

---

## 3. Data model

### 3.1 Entity relationships

```mermaid
erDiagram
    USER ||--o{ BOARD_MEMBER : "belongs to"
    BOARD ||--o{ BOARD_MEMBER : has
    BOARD ||--o{ COLUMN : has
    COLUMN ||--o{ CARD : contains
    USER ||--o{ CARD : "created_by"
    USER |o--o{ CARD : "assignee"
    CARD ||--o{ COMMENT : has
    USER ||--o{ COMMENT : writes
    USER ||--o{ NOTIFICATION : receives
```

### 3.2 Base model (DB-01, DB-02, DB-05)

All models inherit this. It provides the UUID primary key, timestamps, soft delete, and the `active()` query helper.

```python
# backend/app/models/base.py
import uuid
from datetime import datetime, timezone
from app.extensions import db

def utcnow():
    return datetime.now(timezone.utc)

class BaseModel(db.Model):
    __abstract__ = True
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)
    deleted_at = db.Column(db.DateTime(timezone=True), nullable=True)

    @classmethod
    def active(cls):
        return cls.query.filter(cls.deleted_at.is_(None))
```

UUIDs are stored as `String(36)` so the same type works on SQLite (tests) and PostgreSQL (production) (DB-13).

### 3.3 Card model

```python
# backend/app/models/card.py
class Card(BaseModel):
    __tablename__ = "cards"

    column_id   = db.Column(db.String(36), db.ForeignKey("columns.id"), nullable=False, index=True)
    title       = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=True)
    priority    = db.Column(db.String(10), nullable=False, default="medium")
    assignee_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=True, index=True)
    created_by  = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False, index=True)
    completed_at = db.Column(db.DateTime(timezone=True), nullable=True, index=True)
    due_date    = db.Column(db.Date, nullable=True, index=True)
    number      = db.Column(db.Integer, nullable=False)        # per board, DB-14
    order       = db.Column(db.Float, nullable=False)

    column   = db.relationship("BoardColumn", back_populates="cards")
    assignee = db.relationship("User", foreign_keys=[assignee_id])
    comments = db.relationship("Comment", back_populates="card", order_by="Comment.created_at")

    __table_args__ = (
        db.CheckConstraint('"order" > 0', name="ck_cards_order_positive"),
        db.CheckConstraint("priority IN ('low','medium','high','urgent')", name="ck_cards_priority"),
    )
```

The card inherits `id` (UUID), `created_at`, `updated_at`, and `deleted_at` from `BaseModel`. The `order` column is `db.Column(db.Float)` (DB-03). SQLAlchemy quotes the reserved word `order` automatically in generated SQL.

### 3.4 All tables

Every table also has `id`, `created_at`, `updated_at`, and `deleted_at` from `BaseModel`.

| Model (table) | Columns | Constraints and indexes |
|---|---|---|
| `User` (`users`) | `name` String(100), `email` String(255), `password_hash` String(255) | `email` unique + index. No `password` column (DB-09). |
| `Board` (`boards`) | `name` String(100), `owner_id` FK users, `key` String(5), `card_seq` Integer default 0, `company_id` FK companies nullable | `owner_id` and `company_id` indexed. Check `length(key) BETWEEN 2 AND 5`. `columns` relationship `order_by=BoardColumn.order`. |
| `BoardMember` (`board_members`) | `board_id` FK boards, `user_id` FK users, `role` String(10) | Unique (`board_id`, `user_id`). Check `role IN ('admin','member')`. Both FKs indexed. |
| `BoardColumn` (`columns`) | `board_id` FK boards, `name` String(100), `order` **Float**, `color` String(10) default `gray` | Check `"order" > 0` and `color IN ('gray','pink','green','peach','blue','violet')`. `board_id` index. `cards` relationship `order_by=Card.order`. |
| `Card` (`cards`) | see 3.3 | see 3.3 |
| `Comment` (`comments`) | `card_id` FK cards, `user_id` FK users, `content` Text | Both FKs indexed. |
| `Notification` (`notifications`) | `user_id` FK users, `type` String(30), `message` String(255), `board_id` FK nullable, `card_id` FK nullable, `is_read` Boolean default false | `user_id` and `is_read` indexed. Check `type IN ('card_assigned','card_commented','board_member_added')`. |
| `Activity` (`activities`) | `board_id` FK boards, `actor_id` FK users, `card_id` FK nullable, `type` String(30), `detail` String(255) | `board_id` and `created_at` indexed. Check `type IN ('card_created','card_moved','card_completed','comment_added','member_added')`. |
| `Note` (`notes`) | `board_id` FK boards, `user_id` FK users, `title` String(200), `content` Text | `board_id` indexed. Title not blank. |
| `Company` (`companies`) | `owner_id` FK users, `name` String(100) | `owner_id` indexed. Name not blank. |
| `TimeEntry` (`time_entries`) | `card_id` FK cards, `user_id` FK users, `minutes` Integer, `note` String(200) nullable, `logged_at` DateTime | `card_id` and (`user_id`, `logged_at`) indexed. Check `minutes BETWEEN 1 AND 1440`. |

Design notes:
- The column model is named `BoardColumn`, not `Column`, so it never clashes with `db.Column` or `sqlalchemy.Column` in imports.
- Card has no `board_id`. The board is reached through `column_id` → `columns.board_id`, so moving a card can never leave the two out of sync.
- Removing a member soft-deletes the `BoardMember` row. Re-adding the same user restores that row by clearing `deleted_at`, so the unique constraint is never hit.
- Deletes cascade in the service layer by setting `deleted_at` on children in one transaction (DB-06).

### 3.5 Migrations

One initial migration creates all seven tables: `flask db migrate -m "create initial schema"`. Each later change gets its own reviewed migration (DB-10). Render runs `flask db upgrade` before Gunicorn starts.

---

## 4. Ordering strategy (FLOAT)

Columns and cards use the same algorithm (DB-03, DB-04).

| Situation | New `order` |
|---|---|
| First item in an empty column or board | `1024.0` |
| Append to the end | `max(order) + 1024` |
| Drop between `prev` and `next` | `(prev + next) / 2` |
| Drop at the top, above `next` | `next / 2` |
| Drop at the bottom, below `prev` | `prev + 1024` |

**Who computes it.** The client computes the target order in `lib/ordering.ts` from the cards it is showing, and sends it to `PATCH /api/cards/<id>/position`. The server validates it (`CardPositionSchema`, positive float) and saves it.

**Rebalancing (R8.7).** After saving, `card_service.move_card` checks the card's neighbours in the target column. If any neighbour's order is within `1e-6` of the new order, it renumbers all active cards in that column to `1024, 2048, ...` in the same transaction. The response then lists the new orders so the client can update its state.

```json
PATCH /api/cards/<id>/position  ->  200
{ "data": { "card": { ...Card }, "rebalanced": [ { "id": "...", "order": 1024.0 }, ... ] } }
```

`rebalanced` is an empty list when no renumbering happened.

**Column reorder (R6.4).** The column menu has "Move left" and "Move right". The client computes the new order with the same table and sends `PATCH /api/boards/<id>/columns/reorder` with `{ "columns": [ { "id", "order" } ] }`. The route accepts more than one pair so that a client-side rebalance can be saved in one request.

---

## 5. API design

### 5.1 Conventions

- Base path `/api`. JSON in and out.
- Success: `{ "data": ... }`. Failure: `{ "error": "message" }`, plus `"details": { field: [messages] }` for validation errors (BE-03).
- Delete routes return `200 { "data": { "id": "...", "deleted": true } }`.
- Status codes follow BE-04: 200, 201, 400, 401, 403, 404, 409. Unexpected errors return `500 { "error": "Internal server error" }` without a stack trace.
- JWT errors (missing, invalid, expired token) are mapped to `401 { "error": ... }` through Flask-JWT-Extended's `unauthorized_loader`, `invalid_token_loader`, and `expired_token_loader`.
- **Auth column:** `public` = no token. `member` = token and board membership. `admin` = token and admin role on the board. `owner` = token and the row belongs to the user. `user` = any valid token.

### 5.2 Health

| Method | Path | Auth | Request | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/health` | public | none | 200 `{ "status": "ok" }` | none |

### 5.3 Auth blueprint (`app/blueprints/auth/`)

| Method | Path | Auth | Request | Success | Errors |
|---|---|---|---|---|---|
| POST | `/api/auth/register` | public | `{ name, email, password }` (`RegisterSchema`: name 1–100, email, password ≥ 8) | 201 `User` | 400 invalid, 409 email taken |
| POST | `/api/auth/login` | public | `{ email, password }` (`LoginSchema`) | 200 `{ token, expires_in: 86400, user: User }` | 400 invalid, 401 bad credentials |

`User` output (`UserSchema`, BE-07): `{ id, name, email, created_at }`. It never includes a password field.

### 5.4 Boards blueprint (`app/blueprints/boards/`)

| Method | Path | Auth | Request | Success | Errors |
|---|---|---|---|---|---|
| POST | `/api/boards` | user | `{ name }` | 201 `Board` (creator added as admin) | 400 |
| GET | `/api/boards` | user | none | 200 `[Board]` with `my_role`, `member_count` | none |
| GET | `/api/boards/<id>` | member | none | 200 `BoardDetail` | 403, 404 |
| PATCH | `/api/boards/<id>` | admin | any of `{ name, key, company_id }` | 200 `Board` | 400 (incl. company not owned), 403, 404 |
| DELETE | `/api/boards/<id>` | admin | none | 200 deleted (columns and cards soft-deleted too) | 403, 404 |
| GET | `/api/boards/<id>/members` | member | none | 200 `[{ user_id, name, email, role }]` | 403, 404 |
| POST | `/api/boards/<id>/members` | admin | `{ email, role? }` (default `member`) | 201 member | 400, 403, 404 unknown email, 409 already member |
| PATCH | `/api/boards/<id>/members/<user_id>` | admin | `{ role }` | 200 member | 400 last admin, 403, 404 |
| DELETE | `/api/boards/<id>/members/<user_id>` | admin | none | 200 deleted | 400 last admin, 403, 404 |

`BoardDetail`: `{ id, name, my_role, columns: [ { id, name, order, cards: [Card] } ] }`. Columns and cards are sorted by `order` and loaded in 3 queries (DB-12).

### 5.5 Columns blueprint (`app/blueprints/columns/`)

| Method | Path | Auth | Request | Success | Errors |
|---|---|---|---|---|---|
| POST | `/api/boards/<id>/columns` | admin | `{ name }` (colour assigned, R20.7) | 201 `Column` (appended, section 4) | 400, 403, 404 |
| PATCH | `/api/columns/<id>` | admin | any of `{ name, color }` | 200 `Column` | 400, 403, 404 |
| DELETE | `/api/columns/<id>` | admin | none | 200 deleted (cards soft-deleted too) | 403, 404 |
| PATCH | `/api/boards/<id>/columns/reorder` | admin | `{ columns: [ { id: UUID, order: float > 0 } ] }` (`ColumnReorderSchema`) | 200 `[Column]` sorted by order | 400 bad order or column not on board, 403, 404 |

### 5.6 Cards blueprint (`app/blueprints/cards/`)

| Method | Path | Auth | Request | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/cards?assignee=me` | user | query `assignee=me` (`CardListQuerySchema`) | 200 `[Card + board_id, board_name, column_name]` | 400 missing or other value |
| POST | `/api/columns/<id>/cards` | member | `{ title, description?, priority?, due_date?, assignee_id? }` (`CardCreateSchema`) | 201 `Card` | 400 (incl. assignee not a member), 403, 404 |
| PATCH | `/api/cards/<id>` | admin | any of `{ title, description, priority, due_date, assignee_id, is_completed }` (`CardUpdateSchema`) | 200 `Card` | 400, 403, 404 |
| DELETE | `/api/cards/<id>` | admin | none | 200 deleted | 403, 404 |
| PATCH | `/api/cards/<id>/position` | member | `{ column_id: UUID, order: float > 0 }` (`CardPositionSchema`) | 200 `{ card, rebalanced }` | 400 schema or other board, 403, 404 |

`Card` output: `{ id, column_id, number, code, title, description, priority, due_date, assignee: { id, name } | null, created_by, completed_at, comment_count, order, created_at, updated_at }`. `code` is `<board key>-<number>`.

```python
# backend/app/blueprints/cards/schema.py
class CardPositionSchema(Schema):
    class Meta:
        unknown = RAISE
    column_id = fields.UUID(required=True)
    order = fields.Float(required=True, allow_nan=False,
                         validate=validate.Range(min=0, min_inclusive=False))
```

Side effects: setting a new `assignee_id` creates a `card_assigned` notification for that user, unless they assigned themselves (BE-11). `is_completed: true` sets `completed_at = now`, and `false` clears it.

### 5.7 Comments blueprint (`app/blueprints/comments/`)

| Method | Path | Auth | Request | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/cards/<id>/comments` | member | none | 200 `[Comment]` oldest first | 401, 403, 404 |
| POST | `/api/cards/<id>/comments` | member | `{ content }` (`CommentCreateSchema`, trimmed, 1–2000 chars) | 201 `Comment` | 400 missing/blank, 401, 403, 404 |
| PATCH | `/api/comments/<id>` | owner | `{ content }` | 200 `Comment` | 400, 401, 403 not author, 404 |
| DELETE | `/api/comments/<id>` | owner | none | 200 deleted | 401, 403 not author, 404 |

`Comment` output: `{ id, card_id, content, author: { id, name }, created_at, updated_at }`.

Side effect: a new comment creates a `card_commented` notification for the card's creator and assignee, skipping the comment author and skipping duplicates.

### 5.8 Notifications blueprint (`app/blueprints/notifications/`)

| Method | Path | Auth | Request | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/notifications` | user | query `page` (≥1, default 1), `per_page` (1–100, default 20) (`NotificationQuerySchema`) | 200 `{ items, page, per_page, total, unread_count }` newest first | 400 |
| PATCH | `/api/notifications/<id>/read` | owner | none | 200 `Notification` | 403 not owner, 404 |

`Notification` output: `{ id, type, message, board_id, card_id, is_read, created_at }`.

### 5.9 Analytics blueprint (`app/blueprints/analytics/`)

| Method | Path | Auth | Request | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/boards/<id>/analytics` | admin | none | 200 `Analytics` | 403, 404 |

```json
{
  "data": {
    "cards_per_column": [ { "column_id": "...", "column_name": "To Do", "card_count": 3 } ],
    "completed_this_week": 2,
    "week_start": "2026-11-09T00:00:00+00:00",
    "member_activity": [
      { "user_id": "...", "name": "Ihsan", "cards_created": 4, "cards_assigned": 2, "comments": 5 }
    ]
  }
}
```

All three values come from SQL with joins and `group_by` in `analytics/service.py` (DB-11):

| Value | Query shape |
|---|---|
| `cards_per_column` | `BoardColumn` **outer join** `Card` (active) → `group_by(BoardColumn.id)` → `count(Card.id)`, so empty columns return 0 |
| `completed_this_week` | `Card` **join** `BoardColumn` → filter board, active, `completed_at >= week_start` → `count` |
| `member_activity` | `BoardMember` **join** `User`, **outer join** three subqueries (cards created, cards assigned, comments), each grouped by user id and joined through `Card` → `BoardColumn` to scope it to the board |

`week_start` is Monday 00:00 UTC of the current ISO week.

### 5.10 Users blueprint (`app/blueprints/users/`)

| Method | Path | Auth | Request | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/users/me` | user | none | 200 `User` (no password field) | 401 |
| PATCH | `/api/users/me` | user | `{ name?, email? }` (`UserUpdateSchema`, `unknown = RAISE`) | 200 `User` | 400 (incl. any `password` key), 409 email taken |

### 5.11 Authorization flow (BE-09)

`app/utils/permissions.py` loads the target row, walks up to its board, and checks membership:

```
card id -> Card.active() -> BoardColumn.active() -> Board.active() -> BoardMember(board, user)
            404 if missing                                            403 if not a member
                                                                      403 if admin required and role != admin
```

Order of checks: 401 (token) → 400 (body, validated by the route's schema) → 404 (row missing or deleted) → 403 (membership, role, or ownership). Routes validate before calling the service (BE-02). Field rules are already public in this document, so validating first reveals nothing about a board to a non-member.

**Role matrix (R19).** `member` is shown in the UI as "User".

| Action | Admin | User |
|---|---|---|
| Read the board, its columns, cards, comments, and notes | yes | yes |
| Create a card, move a card | yes | yes |
| Edit card details, delete a card | yes | 403 |
| Create, rename, recolour, reorder, or delete a column | yes | 403 |
| Rename or delete the board, set its key or company | yes | 403 |
| Manage members, view analytics | yes | 403 |
| Comment, edit or delete own comment | yes | yes |
| Edit or delete someone else's comment | 403 | 403 |
| Log time on a card | yes | yes |
| Create a note, edit or delete own note | yes | yes |
| Edit or delete someone else's note | yes | 403 |

### 5.12 Card additions (cards blueprint)

| Method | Path | Auth | Request | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/calendar` | user | query `from`, `to` (`YYYY-MM-DD`, at most 62 days apart), `board_id?` (`CalendarQuerySchema`) | 200 `[Card + board_id, board_name, column_name, column_color]` sorted by `due_date` | 400, 403 |
| POST | `/api/cards/<id>/time` | member | `{ minutes: 1–1440, note? }` (`TimeEntryCreateSchema`) | 201 `TimeEntry` | 400, 403, 404 |
| GET | `/api/cards/<id>/time` | member | none | 200 `{ items: [TimeEntry], total_minutes, my_week_minutes }` | 403, 404 |

- **Card numbers (R20.2, DB-14).** `create_card` bumps `boards.card_seq` with one `UPDATE` and uses the new value as `number`, in the same transaction as the insert.
- **Board key (R20.1).** `create_board` takes the first three letters of the first word, in capitals, padded with `X`. Existing boards get a key in the migration.
- **Column colour (R20.7).** `create_column` picks `COLORS[count_of_active_columns % 6]` from `gray, pink, green, peach, blue, violet`.
- **Comment count (R20.5).** `get_board_detail` runs one grouped query, `SELECT card_id, COUNT(*) FROM comments ... GROUP BY card_id`, for the board's cards, and the schema reads the count from that map. The board view goes from 6 to 7 queries, still fixed (NFR-2).
- `TimeEntry` output: `{ id, card_id, minutes, note, author: { id, name }, logged_at }`.

### 5.13 Users additions (users blueprint)

| Method | Path | Auth | Request | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/users/me/stats` | user | none | 200 `{ active_users, active_projects, total_tasks, pending_tasks, time_tracked_week_minutes }` | 401 |
| PATCH | `/api/users/me/password` | user | `{ current_password, new_password }` (`PasswordChangeSchema`, `unknown = RAISE`) | 200 `{ changed: true }` | 400 wrong current password, too short, or same as current |

The statistics come from three aggregate queries: distinct members and boards over the user's memberships, card counts with a conditional sum for pending cards, and a sum of the user's time entries since `week_start` (the same Monday-00:00-UTC helper as analytics).

### 5.14 Activity blueprint (`app/blueprints/activity/`)

| Method | Path | Auth | Request | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/activity` | user | query `page`, `per_page` (`ActivityQuerySchema`, same limits as notifications) | 200 `{ items, page, per_page, total }`, newest first | 400 |

`record_activity(board_id, actor_id, type_, card_id=None, detail="")` adds a row to the current transaction, like `notify()` (BE-11). It is called from `create_card` (`card_created`), `move_card` when the column changes (`card_moved`), `update_card` when `is_completed` becomes true (`card_completed`), `add_comment` (`comment_added`), and `add_member` (`member_added`). `Activity` output: `{ id, type, detail, board: { id, name }, card: { id, code, title } | null, actor: { id, name }, created_at }`.

### 5.15 Notes blueprint (`app/blueprints/notes/`)

| Method | Path | Auth | Request | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/boards/<id>/notes` | member | none | 200 `[Note]` newest first | 403, 404 |
| POST | `/api/boards/<id>/notes` | member | `{ title: 1–200, content: ≤ 20 000 }` (`NoteCreateSchema`) | 201 `Note` | 400, 403, 404 |
| PATCH | `/api/notes/<id>` | author or admin | any of `{ title, content }` (`NoteUpdateSchema`) | 200 `Note` | 400, 403, 404 |
| DELETE | `/api/notes/<id>` | author or admin | none | 200 deleted | 403, 404 |

`Note` output: `{ id, board_id, title, content, author: { id, name }, created_at, updated_at }`.

### 5.16 Companies blueprint (`app/blueprints/companies/`)

| Method | Path | Auth | Request | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/companies` | user | none | 200 `[Company + boards: [{ id, name }]]` | 401 |
| POST | `/api/companies` | user | `{ name: 1–100 }` (`CompanyNameSchema`) | 201 `Company` | 400 |
| PATCH | `/api/companies/<id>` | owner | `{ name }` | 200 `Company` | 400, 403, 404 |
| DELETE | `/api/companies/<id>` | owner | none | 200 deleted, linked boards get `company_id = NULL` | 403, 404 |

A board is linked through `PATCH /api/boards/<id>` with `company_id` (R27.4). The boards service checks that the admin owns that company.

### 5.17 Search blueprint (`app/blueprints/search/`)

| Method | Path | Auth | Request | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/search` | user | query `q`, 2–100 characters (`SearchQuerySchema`) | 200 `{ boards: [{ id, name, key }], cards: [{ id, code, title, board_id, board_name, column_name }] }`, at most 20 in total | 400 |

Boards and cards match `ILIKE '%q%'` on the name or title. A `q` that looks like a code (`^[A-Za-z]{2,5}-\d+$`) also matches `key` and `number` exactly. Every query is limited to the user's active memberships and starts from `active()` (DB-05).

---

## 6. Frontend design

### 6.1 Pages

| Route | File | Type | Data | Main components |
|---|---|---|---|---|
| `/register` | `app/register/page.tsx` | Server shell, Client form | `POST /api/auth/register` | `AuthShell`, `RegisterForm` (client), `TextField`, `BaseButton` |
| `/login` | `app/login/page.tsx` | Server shell, Client form | `POST /api/auth/login` | `AuthShell`, `LoginForm` (client), `TextField`, `BaseButton` |
| `/` | `app/(app)/page.tsx` | **Server** | `GET /api/users/me/stats`, `GET /api/boards` (in parallel) | `StatCards`, `BoardGrid`; `CreateBoardForm` in `BaseModal`, mounted once in `AppShell` |
| `/boards/[id]` | `app/(app)/boards/[id]/page.tsx` | **Server** | `GET /api/boards/<id>`, `GET /api/boards/<id>/members`, `GET /api/users/me/stats` (in parallel) | `BoardHeader` (client: `MembersPanel`, `AnalyticsPanel` and `BoardSettingsForm` for Admins), `StatCards`, `KanbanBoard` (client) |
| (modal on `/boards/[id]`) | `components/cards/CardDetailModal.tsx` | Client | `GET/POST /api/cards/<id>/comments`, `PATCH/DELETE /api/comments/<id>`, `PATCH /api/cards/<id>` | `BaseModal` → card fields + `CommentList` + `CommentForm` |
| `/my-tasks` | `app/(app)/my-tasks/page.tsx` | **Server** | `GET /api/cards?assignee=me` | `PagePanel`, cards grouped by board (open first, soonest due first), `BaseBadge` |
| `/profile` | `app/(app)/profile/page.tsx` | Server shell, Client form | `PATCH /api/users/me` | `PagePanel`, `ProfileForm` (client) pre-filled from `AuthContext`, `BaseButton` |
| `/activity` | `app/(app)/activity/page.tsx` | **Server** | `GET /api/activity?page=&per_page=50` | `PagePanel`, rows grouped by UTC day (Today, Yesterday, then dates), Older / Newer links |
| `/calendar` | `app/(app)/calendar/page.tsx` | Server shell, Client calendar | `GET /api/calendar` (the 42 days on screen) | `PagePanel`, `MonthCalendar` (client) |
| `/notes` | `app/(app)/notes/page.tsx` | Server shell (`GET /api/boards`), Client notes | `GET`/`POST /api/boards/<id>/notes`, `PATCH`/`DELETE /api/notes/<id>` | `PagePanel`, `NotesView` (board picker, note tiles), `NoteForm` in `BaseModal` |
| `/companies` | `app/(app)/companies/page.tsx` | Server shell (`GET /api/companies`, `GET /api/boards`), Client view | `POST /api/companies`, `PATCH`/`DELETE /api/companies/<id>`, `PATCH /api/boards/<id>` `{ company_id }` | `PagePanel`, `CompaniesView` (company tiles, Link a board), name form in `BaseModal` |
| `/help` | `app/(app)/help/page.tsx` | **Server** | none | `PagePanel`, static sections |
| `/settings` | `app/(app)/settings/page.tsx` | Server shell, Client form | `PATCH /api/users/me/password` | `PagePanel`, `PasswordForm` (client), `BaseButton` |

`app/layout.tsx` wraps every page in `AuthProvider` and `<Toaster />`. The signed-in pages live in the route group `app/(app)/`, so their files are `app/(app)/<route>/page.tsx`; a route group adds a layout without changing any URL. `app/(app)/layout.tsx` fetches the user's boards and the three newest activities on the server and renders `AppShell` (`Sidebar` + `Header`, section 6.8) around the page. `/login` and `/register` sit outside the group, so they have no shell.

Server Component pages pass their data to a Client Component as initial props. After a mutation, the client updates its own state, and Dashboard calls `router.refresh()` to re-run the server fetch.

### 6.2 Authentication and session (FE-08)

```mermaid
sequenceDiagram
    participant U as User
    participant L as /login (client)
    participant A as AuthContext
    participant API as Flask
    U->>L: email + password
    L->>API: POST /api/auth/login
    API-->>L: { data: { token, expires_in, user } }
    L->>A: login(token, user)
    A->>A: state + cookie "revotask_token" (max-age = expires_in, SameSite=Lax, Secure) + cookie "revotask_user"
    L->>U: router.replace("/")
```

- **Storage.** The token is kept in `AuthContext` state and mirrored to a `revotask_token` cookie so that `proxy.ts` and Server Components can read it. The user object `{ id, name, email, created_at }` goes to a second cookie, `revotask_user`, with the same max-age, so a reload restores it without an extra request (R3.5). The root layout reads both cookies with `getServerSession()` (`lib/serverAuth.ts`) and passes them to `AuthProvider`, so the server and the browser render the same signed-in header on the first paint. A token whose `exp` has passed counts as no session.
- **Trade-off.** The cookie is set by client JS, so it cannot be `httpOnly`, and an XSS bug could read it. I accept this for this version because the token expires in 24 hours, React escapes output by default, and the app renders no user HTML. An `httpOnly` cookie set by a Next.js route handler is the upgrade path.
- **Redirects.** `proxy.ts` matches `/`, `/boards/:path*`, `/my-tasks`, `/profile`, `/activity`, `/calendar`, `/notes`, `/companies`, `/help`, and `/settings` (the protected pages in R3.1). With no cookie it redirects to `/login`. `/login` and `/register` redirect to `/` when a cookie exists.
- **Server-side 401.** Server Components fetch through `serverApi()` (`lib/serverAuth.ts`). With no session it calls `redirect("/login")`. If the API rejects the token with 401, it calls `redirect("/logout")`: the route handler `app/logout/route.ts` deletes both cookies and then redirects to `/login`. Nothing links to `/logout` with `<Link>`, because Next.js prefetches links.
- **Client-side 401.** While signed in, `useErrorHandler` calls `logout()`, which redirects to `/login` (R3.3). While signed out (a wrong password on `/login`), it shows the server's message and stays on the page (R2.4).
- **Logout.** `logout()` clears state and both cookies, then calls `router.replace("/login")` and `router.refresh()`.

### 6.3 API client (`lib/apiClient.ts`, FE-03)

```ts
export async function apiClient<T>(path: string, opts: {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string | null;   // passed explicitly by Server Components
} = {}): Promise<T>
```

1. Base URL: `typeof window === "undefined" ? process.env.API_BASE_URL : process.env.NEXT_PUBLIC_API_BASE_URL`.
2. Token: `opts.token`, or in the browser the token from the `revotask_token` cookie. Sent as `Authorization: Bearer <token>`.
3. On a 2xx response it returns `json.data`, typed as `T`.
4. On a non-2xx response it throws `new ApiError(status, json.error ?? "Request failed")` (`lib/errors.ts`). Network failures throw `ApiError(0, "Network error")`.
5. Server-side calls use `cache: "no-store"` so boards are never served stale. `serverApi()` wraps the call in React's `cache()`, which lasts for one server render only: when the shell layout and the page both ask for `/api/boards`, the API is called once, and the next request fetches fresh data again.

### 6.4 Hooks

| Hook | Responsibility | Key behaviour |
|---|---|---|
| `useDragAndDrop(initialColumns)` | Card drag between columns (FE-09) | Native `draggable`, `onDragStart` stores card id in `dataTransfer`, `onDragOver` computes the drop index from the pointer Y against card midpoints, `onDrop` takes a snapshot → updates state → `PATCH /position` → applies `rebalanced` on success, or restores the snapshot and calls `handleError` on failure. Returns `{ columns, setColumns, dragHandlers, dropHandlers, draggingId }`. |
| `useNotifications()` | Polling (FE-10) | Fetches on mount, then `setInterval(load, 30_000)`, cleared on unmount or logout. Exposes `{ items, unreadCount, markRead }`. `markRead` lowers the count optimistically. |
| `useErrorHandler()` | Error to toast (FE-04) | 400 → server message; 401 while signed in → "Your session expired. Please log in again." + logout, while signed out → server message, no logout (R2.4); 403 → "You don't have permission to do that."; 404 → "Not found."; 409 → server message; 0 → "Can't reach the server."; ≥500 → "Something went wrong. Please try again." |
| `useDebounce(value, 300)` | Search (FE-11) | Returns the value 300 ms after it stops changing. |
| `useSlowRequest(5000)` | Cold-start notice | `track(promise)` sets `slow` when a request runs past 5 s, so the auth forms can say the free Render server is waking up (8). |

`handleError(error, { toast: false })` maps the message and still logs out on a signed-in 401, but shows no toast. Forms that already show the error on the page (under a field, or in a `FormAlert` above the submit button) pass it, so the user never reads the same message twice.

`lib/toast.ts` exports `showSuccess`, `showError`, and `showLoading`, which wrap `toast.success`, `toast.error`, and `toast.loading` from react-hot-toast.

### 6.5 Shared components (FE-05, FE-06)

| Component | Props | Notes |
|---|---|---|
| `BaseButton` | `variant: "primary" \| "secondary" \| "destructive" \| "dashed"`, `size?: "sm" \| "md" \| "lg" \| "tile"`, `loading?`, plus native button props | Shows a spinner and sets `disabled` while `loading`. Visible focus ring. |
| `BaseBadge` | `color: "gray" \| "blue" \| "green" \| "amber" \| "red" \| "brand"`, `icon?`, `children` | Always renders text; the icon is `aria-hidden`. Priority mapping from `priorityTone` (6.9): low → green, medium → amber, high → brand, urgent → red. |
| `BaseModal` | `open`, `onClose`, `title`, `children` | Portal, overlay click closes, Escape closes, focus trap, focus returns to the trigger, `role="dialog"`, `aria-modal`, `aria-labelledby`. Full screen below `sm`, centered card above. Modals stack: only the newest answers Escape and Tab, so a confirmation opened over a form closes on its own. |
| `TextField` | `label`, `error?`, `hint?`, plus native input props (controlled by the parent) | Label linked to the input. The error, or else the hint, is linked with `aria-describedby`; an error also sets `aria-invalid` and `role="alert"` (FE-07). |
| `IconButton` | `label` (required), `variant?: "ghost" \| "boxed"`, `size?: "sm" \| "md"` | Icon-only button; `label` is the accessible name (FE-13). `iconButtonClasses()` gives a `<Link>` the same look. |
| `MenuItem` | `href?` or `onClick`, `icon?`, `tone?: "default" \| "danger"`, `wrap?` | One dropdown row: a link with `href`, a button otherwise. Used by the bell and the sidebar menus. |

### 6.6 Board Detail UI

- **Layout:** the board name, key, and your role, then `StatCards` (R22.3), then a toolbar (Filter, search, New) above a horizontal scroller `flex gap-3 overflow-x-auto` holding `w-72 shrink-0` columns (FE-12). Add column is a dashed tile after the last column, for Admins. The board header has Members (everyone can see who is on the board; Admins add by email, change roles, and remove people, including leaving themselves), and for Admins Analytics and a ⋮ menu with board settings (name and card key) and Delete board. On a phone the search takes the first toolbar row and the columns scroll sideways inside their own strip.
- **Column menu (Admin, FE-20):** ⋮ on the column header: Rename, Move left / Move right (one `PATCH /columns/reorder` with the moved column's new midpoint order), six colour swatches, and Delete, which asks first and says how many cards go with it. The menu is portalled and placed under the button, so the scrolling board can't clip it.
- **Not found:** the page treats a 403 (not a member) like a 404 and shows the not-found page, so it doesn't confirm that a board id exists.
- **Search (R14):** `SearchInput` holds the raw text. `KanbanBoard` filters each column's cards with `useDebounce(query, 300)` using a case-insensitive `title.includes`. If nothing matches, it shows "No cards match". Drag is turned off while a filter is active, because the drop position would be computed from a partial list.
- **Card click** anywhere on the card opens `CardDetailModal`; the card's title is a button, so keyboard users Tab to it and press Enter. **Keyboard path (FE-13):** the modal's **Status** `<select>` (one option per column) calls the same position endpoint, appending the card to the chosen column; the card flies there (R33.3) and flies back if the save fails.
- **Modal layout:** Admins get the editable fields (title, description, priority, due date, assignee) with Save changes, which sends only the fields that changed, plus Mark complete and Delete (asks first). Users see the same fields as text. Everyone gets Status, comments, and the Time box (your minutes this week, the card total, Log time).
- **Comment editing (R9.9):** `CommentItem` shows Edit and Delete only when `comment.author.id === user.id`. Edit swaps the text for a textarea with Save and Cancel buttons.

### 6.7 Environment variables

| Project | Variable | Example | Used by |
|---|---|---|---|
| backend | `FLASK_APP` | `app:create_app` | Flask CLI |
| backend | `FLASK_ENV` | `development` | config selection |
| backend | `DATABASE_URL` | `postgresql://user:pass@host:5432/revotask` | SQLAlchemy |
| backend | `SECRET_KEY` | `change-me` | Flask |
| backend | `JWT_SECRET_KEY` | `change-me-too` | Flask-JWT-Extended |
| backend | `CORS_ORIGINS` | `http://localhost:3000,https://revotask.vercel.app` | Flask-CORS |
| frontend | `NEXT_PUBLIC_API_BASE_URL` | `http://localhost:5000` | Client Components |
| frontend | `API_BASE_URL` | `http://localhost:5000` | Server Components |
| frontend | `E2E_BASE_URL` | `https://revotask.vercel.app` | Playwright |

`config.py` rewrites a `postgres://` or `postgresql://` URL (the formats Render, Railway, Neon, and Supabase give) to `postgresql+psycopg://`, which SQLAlchemy needs for the psycopg 3 driver, and adds `sslmode=require` in production (DB-13). psycopg 3 is used because psycopg2 has no wheels for current Python versions.

### 6.8 App shell (R32)

| Sidebar item | Goes to |
|---|---|
| Workspace name | menu: switch board, log out |
| Search (Ctrl+K) | `SearchPalette` in `BaseModal` (R30) |
| Overview | `/` |
| Activity | `/activity` |
| Task | the board opened most recently (`localStorage` key `revotask_last_board`), otherwise the first board, otherwise `/` |
| Calendar | `/calendar` |
| Notes | `/notes` |
| Companies | `/companies` |
| More | expands to My Tasks (`/my-tasks`) and Profile (`/profile`) |
| Recent Activities | the newest three items from `GET /api/activity?per_page=3` |
| Group Collections | the user's boards from `GET /api/boards`, plus New board |
| Help Center | `/help` |
| Settings | `/settings` |
| User menu | Profile, Settings, Log out |

- **Top bar:** breadcrumbs, member avatars on board pages, `NotificationBell`, a Help button, and Create Task. Create Task opens `AddCardForm` for the current board, or a board picker first on other pages; picking a board opens `/boards/<id>?new=card`, which starts with the form open. The board page tells the shell its members and its add-card action through `ShellContext.activeBoard` while it is open.
- **Stat cards (R22.3):** `StatCards` sits under the greeting on `/` and `/boards/[id]`, with data from `GET /api/users/me/stats`.
- **Layout:** the app fills the viewport. The sidebar is `sticky top-0 h-dvh` and scrolls on its own. Below 860 px (the `shell` breakpoint in `globals.css`) it becomes a drawer opened by a menu button; Escape, the backdrop, or any link closes it, and while it is closed it is `invisible`, so Tab skips it.
- **Menus:** the workspace menu, the account menu, and the bell close on Escape or a click outside (`hooks/useDismiss.ts`). Menu triggers that show visible text (workspace, account) take their accessible name from that text, not an `aria-label`. These triggers, the fold-away section headers, and More are written in place in `Sidebar.tsx`: they are disclosure and menu controls with their own layout, not actions, so `BaseButton` and `IconButton` don't fit them.
- **Bell (task 25):** `useNotifications` polls `GET /api/notifications?per_page=10`. A failed background poll is silent and retried 30 s later; a 401 goes through `useErrorHandler`, which logs the user out.

### 6.9 Theme: Iris (R33.1, FE-17)

| Token | Value | Used for |
|---|---|---|
| `brand-50` to `brand-700` | `#eef2ff`, `#e0e7ff`, `#c7d2fe`, `#a5b4fc`, `#818cf8`, `#6366f1`, `#4f46e5`, `#4338ca` | tints, borders, text, focus rings |
| `bg-brand-gradient` | `#6366f1` to `#4338ca` | primary buttons, the active menu item, the today marker |
| `columnTone` | gray, pink, green, peach, blue, violet | column header pills (R20.7) |
| `priorityTone` | low green, medium amber, high brand, urgent red | priority badges |
| Surfaces | page `#f4f4f6`, panels `#ffffff`, cards `#f8f8fa`, lines `#eaeaee` | |

White text on the button gradient has a contrast of at least 4.5:1.

### 6.10 Motion (R33.2–R33.6, FE-18)

| Interaction | Effect | Duration |
|---|---|---|
| Drag starts | A ghost copy of the card lifts (`rotate(4deg) scale(1.03)` and a shadow). A dashed placeholder takes its place. | 200 ms |
| Drag moves | The placeholder moves to the drop index, the other cards slide (FLIP), and the target column tints | 240 ms |
| Drop | The ghost settles into the placeholder, the card appears, and the column counts bump | 220 ms |
| Status changed in the modal | The card flies in an arc from its old slot to the end of the new column | 560 ms |
| Save fails | The card flies back to its original slot, then shakes | 560 ms + 400 ms |
| Card created or revealed by a filter | It slides up and fades in | 350 ms |
| Tab change | The highlight slides under the active tab | 280 ms |

The drop index is computed from `offsetTop` (the layout position), not `getBoundingClientRect()`, so the index never jumps while cards are mid-animation. The browser's own drag image is replaced by a transparent pixel so that only the tilted ghost shows. `usePrefersReducedMotion()` turns every effect off.

### 6.11 Board views (R25, R31, R19.7)

- **Tabs:** Kanban, Timeline, and Calendar (`BoardViewTabs`), with the choice kept in the URL as `?view=`, so a reload or a shared link opens the same tab. The search and Filter apply to Kanban and Timeline; the Calendar tab has its own month controls.
- **Composite controls:** a calendar day is a button that holds the date, up to two chips, and "+N more"; like the sidebar's toggles (6.8) it is written in place in `MonthCalendar.tsx`, because it is a grid cell, not an action that `BaseButton` or `TileButton` describes.
- **Timeline:** one row per card over a 21-day window centred on today. The bar runs from `created_at` to `due_date`, coloured by `columnTone`. Cards without a due date show "No due date".
- **Calendar tab:** `MonthCalendar` with `board_id` set.
- **Filter:** priority chips, applied in the browser and combined with search. Dragging is off while a filter or search is active (R31.2).
- **Role-aware controls (FE-20):** `can(myRole, action)` hides the column menu, add-column button, and card delete for Users. `CardDetailModal` shows Status, comments, and Log time as editable for everyone, and the other fields read-only for Users.

---

## 7. Testing design

| Layer | Tool | Location | What it covers |
|---|---|---|---|
| API unit + integration | pytest, Flask test client, SQLite in-memory | `backend/tests/` | Every route's success path and each documented error status (BE-15). `test_comments.py` includes 201, 400 missing content, 401 no token, and 403 not author. `test_boards.py` asserts `GET /api/boards/<id>` runs a fixed number of queries (NFR-2). |
| Component | Jest + React Testing Library | `frontend/__tests__/` | `BaseButton` variants, `BaseModal` Escape and focus, Register/Login validation, `NotificationBell` count, `useDragAndDrop` revert on error (FE-16) |
| End to end | Playwright | `frontend/e2e/` | Runs against the live Vercel URL (`E2E_BASE_URL`) |

**Playwright suites.** No `waitForTimeout` is allowed. All waits are web-first assertions (FE-14).

`e2e/auth.spec.ts`
1. A valid login redirects to `/`.
2. Invalid credentials show an error and the page stays on `/login`.
3. An unauthenticated visit to `/` redirects to `/login`.
4. After logout, visiting `/` redirects to `/login`.

`e2e/kanban.spec.ts` (one serial journey with a fresh user created through the API)
1. Log in.
2. Create a board.
3. Add the columns "To Do" and "Done".
4. Create a card in "To Do".
5. Drag the card to "Done".
6. Reload the page, and the card is still in "Done".
7. Open the card and add a comment.
8. Edit the comment, and the new text is shown.

`e2e/features.spec.ts`
- Search shows only the matching card, and shows "No cards match" for a miss.
- After a second user adds this user to a board (set up through the API), the bell shows an unread count.
- Mobile project (iPhone 13 viewport): the board page scrolls horizontally, and the page itself has no overflow (`document.documentElement.scrollWidth - innerWidth <= 0`).

**Hydration.** Every spec that types into a server-rendered form first calls `waitForHydration()` (`e2e/helpers/api.ts`), which waits until React has attached to the element. WebKit hydrates late enough that text typed before that point never reaches React state. It is a wait on a real condition, not a sleep.

---

## 8. Deployment design

| Service | Platform | Root | Build | Start |
|---|---|---|---|---|
| API | Render (free web service) | `backend/` | `pip install -r requirements.txt` | `flask db upgrade && gunicorn "app:create_app()" --bind 0.0.0.0:$PORT --workers 2` |
| Database | Supabase PostgreSQL (free) | none | none | Session pooler string set as `DATABASE_URL` on Render |
| Web | Vercel | `frontend/` | `next build` | managed |

Deploy order: database → API (set `CORS_ORIGINS` to the Vercel URL after it exists) → web (set both API URLs to the Render URL). Smoke check: `GET /api/health`, then register and log in from Postman, then `backend/scripts/smoke_live.py <url>`.

- **Supabase connection:** use the **Session pooler** string (`…pooler.supabase.com:5432`, user `postgres.<project-ref>`). The Direct string is IPv6 only, and Render connects over IPv4. The Transaction pooler (port 6543) breaks prepared statements.
- **Free-plan limits:** Render sleeps after 15 idle minutes (about a minute to wake). Supabase pauses a project after a week of low activity (resume in the dashboard). Details and the first-deploy log are in `docs/deployment-notes.md`.

---

## 9. Traceability: acceptance criteria → implementation

Every acceptance criterion in `requirements.md` is listed. Task IDs are assigned in `tasks.md`.

| AC | Flask route | Next.js page / component | Design ref |
|---|---|---|---|
| R1.1 | `POST /api/auth/register` | none | 5.3, DB-09 |
| R1.2 | `POST /api/auth/register` | none | 5.3 |
| R1.3 | `POST /api/auth/register` | none | 5.1, 5.3 |
| R1.4 | none | `/register` | 6.1, FE-07 |
| R1.5 | `POST /api/auth/register` | `/register` | 6.1 |
| R2.1 | `POST /api/auth/login` | none | 5.3, BE-08 |
| R2.2 | `POST /api/auth/login` | none | 5.3, BE-10 |
| R2.3 | `POST /api/auth/login` | `/login`, `AuthContext` | 6.2 |
| R2.4 | `POST /api/auth/login` | `/login` | 6.2 |
| R3.1 | none | `proxy.ts` → `/login` | 6.2 |
| R3.2 | none | `Header` Logout → `/login` | 6.2 |
| R3.3 | any route returning 401 | `useErrorHandler` | 6.2, 6.4 |
| R3.4 | all non-public routes | none | 5.1 |
| R3.5 | none | `AuthContext` (token and user cookies) | 6.2 |
| R4.1 | `POST /api/boards` | `/` `CreateBoardForm` | 5.4 |
| R4.2 | `GET /api/boards` | `/` | 5.4 |
| R4.3 | `PATCH /api/boards/<id>` | `/boards/[id]` header | 5.4 |
| R4.4 | `DELETE /api/boards/<id>` | `/boards/[id]` header | 5.4, DB-06 |
| R4.5 | `PATCH`, `DELETE /api/boards/<id>` | none | 5.4, 5.11 |
| R4.6 | `GET /api/boards/<id>` | none | 5.11 |
| R4.7 | `GET /api/boards` | `/` (Server Component) | 6.1 |
| R5.1 | `GET /api/boards/<id>` | none | 5.4, DB-12 |
| R5.2 | `GET /api/boards/<id>` | `/boards/[id]` (Server Component) | 6.1 |
| R5.3 | none | `/boards/[id]` `KanbanBoard` | 6.6, FE-12 |
| R6.1 | `POST /api/boards/<id>/columns` | `/boards/[id]` `AddColumnForm` | 5.5, 4 |
| R6.2 | `PATCH /api/columns/<id>` | `KanbanColumn` header | 5.5 |
| R6.3 | `DELETE /api/columns/<id>` | `KanbanColumn` menu | 5.5, DB-06 |
| R6.4 | `PATCH /api/boards/<id>/columns/reorder` | `KanbanColumn` Move left/right | 5.5, 4 |
| R6.5 | `PATCH /api/boards/<id>/columns/reorder` | none | 5.5 |
| R6.6 | `POST /api/boards/<id>/columns` | `/boards/[id]` | 6.1 |
| R7.1 | `POST /api/columns/<id>/cards` | `AddCardForm` | 5.6, 4 |
| R7.2 | `PATCH /api/cards/<id>` | `CardDetailModal` | 5.6 |
| R7.3 | `PATCH /api/cards/<id>` | `CardDetailModal` complete toggle | 5.6 |
| R7.4 | `POST /api/columns/<id>/cards`, `PATCH /api/cards/<id>` | none | 5.6 |
| R7.5 | `DELETE /api/cards/<id>` | `CardDetailModal` | 5.6 |
| R7.6 | none | `CardItem` + `BaseBadge` | 6.5 |
| R8.1 | `PATCH /api/cards/<id>/position` | none | 5.6 |
| R8.2 | `PATCH /api/cards/<id>/position` (`CardPositionSchema`) | none | 5.6 |
| R8.3 | `PATCH /api/cards/<id>/position` | none | 5.6 |
| R8.4 | `PATCH /api/cards/<id>/position` | `/boards/[id]` `useDragAndDrop`, `lib/ordering.ts` | 4, 6.4 |
| R8.5 | none | `useDragAndDrop` | 6.4, FE-09 |
| R8.6 | `GET /api/boards/<id>` | `/boards/[id]` | 4, 5.4 |
| R8.7 | `PATCH /api/cards/<id>/position` | `useDragAndDrop` applies `rebalanced` | 4, DB-04 |
| R9.1 | `POST /api/cards/<id>/comments` | `CommentForm` | 5.7 |
| R9.2 | `POST /api/cards/<id>/comments` | none | 5.7 |
| R9.3 | all comment routes | none | 5.1, 5.7 |
| R9.4 | `GET /api/cards/<id>/comments` | `CommentList` | 5.7 |
| R9.5 | `PATCH /api/comments/<id>` | `CommentItem` | 5.7 |
| R9.6 | `DELETE /api/comments/<id>` | `CommentItem` | 5.7 |
| R9.7 | `PATCH`, `DELETE /api/comments/<id>` | none | 5.7, 5.11 |
| R9.8 | `POST /api/cards/<id>/comments` | `CardDetailModal` → `BaseModal` + `CommentList` | 6.1 |
| R9.9 | `PATCH /api/comments/<id>` | `CommentItem` | 6.6 |
| R10.1 | `PATCH /api/cards/<id>`, `POST /api/columns/<id>/cards`, `POST /api/cards/<id>/comments`, `POST /api/boards/<id>/members` | none | 5.6, 5.7, BE-11 |
| R10.2 | `GET /api/notifications` | none | 5.8 |
| R10.3 | `GET /api/notifications` | none | 5.8 |
| R10.4 | `PATCH /api/notifications/<id>/read` | none | 5.8 |
| R10.5 | `GET /api/notifications` | `useNotifications` | 6.4 |
| R10.6 | `GET /api/notifications` | `NotificationBell` in `Header` | 6.1 |
| R10.7 | `PATCH /api/notifications/<id>/read` | `NotificationBell` dropdown | 6.4 |
| R11.1 | `GET /api/boards/<id>/analytics` | none | 5.9 |
| R11.2 | `GET /api/boards/<id>/analytics` | none | 5.9 |
| R11.3 | `GET /api/boards/<id>/analytics` | none | 5.9 |
| R11.4 | `GET /api/boards/<id>/analytics` (`analytics/service.py`) | none | 5.9, DB-11 |
| R11.5 | `GET /api/boards/<id>/analytics` | none | 5.9, 5.11 |
| R11.6 | `GET /api/boards/<id>/analytics` | `/boards/[id]` `AnalyticsPanel` | 6.1 |
| R12.1 | `GET /api/boards/<id>/members` | `MembersPanel` | 5.4 |
| R12.2 | `POST /api/boards/<id>/members` | `AddMemberForm` in `BaseModal` | 5.4 |
| R12.3 | `POST /api/boards/<id>/members` | none | 5.4 |
| R12.4 | `PATCH /api/boards/<id>/members/<user_id>` | `MembersPanel` role select | 5.4 |
| R12.5 | `DELETE /api/boards/<id>/members/<user_id>` | `MembersPanel` | 5.4 |
| R12.6 | `PATCH`, `DELETE /api/boards/<id>/members/<user_id>` | none | 5.4 |
| R12.7 | `POST`, `PATCH`, `DELETE` member routes | none | 5.4, 5.11 |
| R13.1 | `GET /api/cards?assignee=me` | none | 5.6 |
| R13.2 | `GET /api/cards?assignee=me` | none | 5.6 |
| R13.3 | `GET /api/cards?assignee=me` | `/my-tasks` (Server Component) | 6.1 |
| R13.4 | none | `/my-tasks` empty state | 6.1 |
| R14.1 | none | `/boards/[id]` `SearchInput` + `useDebounce` | 6.6, FE-11 |
| R14.2 | none | `/boards/[id]` `KanbanBoard` | 6.6 |
| R14.3 | none | `/boards/[id]` `KanbanBoard` | 6.6 |
| R15.1 | `GET /api/users/me` | none | 5.10, BE-07 |
| R15.2 | `PATCH /api/users/me` | `/profile` | 5.10 |
| R15.3 | `PATCH /api/users/me` | none | 5.10, BE-10 |
| R15.4 | `PATCH /api/users/me` | none | 5.10 |
| R15.5 | `PATCH /api/users/me` | `/profile` + `AuthContext` | 6.1 |
| R16.1 | `GET /api/health` | none | 5.2 |
| R17.1 | all routes | none | 5.1, BE-03 |
| R17.2 | none | `lib/apiClient.ts`, `lib/errors.ts` | 6.3 |
| R17.3 | none | `useErrorHandler`, `lib/toast.ts` | 6.4 |
| R17.4 | none | all forms via `lib/toast.ts` | 6.4 |
| R18.1 | none | `components/shared/BaseButton`, used on `/my-tasks`, `/profile`, and all pages | 6.5 |
| R18.2 | none | `components/shared/BaseBadge` | 6.5 |
| R18.3 | none | `components/shared/BaseModal` wrapping all forms | 6.5 |
| R18.4 | none | `BaseModal` | 6.5, FE-13 |
| R19.1 | all board routes (membership role) | `MembersPanel` role labels | 5.11, BE-09 |
| R19.2 | `POST /api/columns/<id>/cards`, `PATCH /api/cards/<id>/position` | `/boards/[id]` | 5.11 |
| R19.3 | `PATCH /api/cards/<id>`, `DELETE /api/cards/<id>` | none | 5.11 |
| R19.4 | `POST /api/boards/<id>/columns`, `PATCH`/`DELETE /api/columns/<id>`, `PATCH /api/boards/<id>/columns/reorder` | none | 5.11 |
| R19.5 | all Admin routes | none | 5.11 |
| R19.6 | comment routes, `POST /api/cards/<id>/time` | `CardDetailModal` | 5.7, 5.11 |
| R19.7 | none | `/boards/[id]` `KanbanBoard`, `CardDetailModal` via `can()` | 6.11, FE-20 |
| R20.1 | `POST /api/boards`, `PATCH /api/boards/<id>` | none | 3.4, 5.4, 5.12 |
| R20.2 | `POST /api/columns/<id>/cards` | none | 5.12, DB-14 |
| R20.3 | `POST /api/columns/<id>/cards`, `PATCH /api/cards/<id>` | none | 5.6 |
| R20.4 | `POST /api/columns/<id>/cards`, `PATCH /api/cards/<id>` | none | 5.6 |
| R20.5 | `GET /api/boards/<id>` | none | 5.12, DB-12 |
| R20.6 | none | `CardItem` | 6.11, FE-17 |
| R20.7 | `POST /api/boards/<id>/columns`, `PATCH /api/columns/<id>` | `KanbanColumn` header pill | 5.12, 6.9 |
| R21.1 | `POST /api/cards/<id>/time` | none | 5.12 |
| R21.2 | `POST /api/cards/<id>/time` | none | 5.12 |
| R21.3 | `GET /api/cards/<id>/time` | none | 5.12 |
| R21.4 | `GET`, `POST /api/cards/<id>/time` | `CardDetailModal` | 6.11 |
| R22.1 | `GET /api/users/me/stats` | none | 5.13 |
| R22.2 | `GET /api/users/me/stats` | none | 5.13, DB-11 |
| R22.3 | `GET /api/users/me/stats` | `/`, `/boards/[id]` `StatCards` | 6.8 |
| R23.1 | card, comment, and member routes | none | 5.14 |
| R23.2 | `GET /api/activity` | none | 5.14 |
| R23.3 | `GET /api/activity` | `/activity`, sidebar Recent Activities | 6.1, 6.8 |
| R24.1 | `GET /api/calendar` | none | 5.12 |
| R24.2 | `GET /api/calendar` | none | 5.12 |
| R24.3 | `GET /api/calendar` | `/calendar`, `/boards/[id]` Calendar tab | 6.1, 6.11 |
| R25.1 | `GET /api/boards/<id>` | `/boards/[id]` Timeline tab | 6.11 |
| R25.2 | none | `/boards/[id]` Timeline tab | 6.11 |
| R26.1 | `GET /api/boards/<id>/notes` | none | 5.15 |
| R26.2 | `POST /api/boards/<id>/notes` | none | 5.15 |
| R26.3 | `PATCH`, `DELETE /api/notes/<id>` | none | 5.11, 5.15 |
| R26.4 | notes routes | `/notes` | 6.1 |
| R27.1 | `POST /api/companies` | none | 5.16 |
| R27.2 | `GET /api/companies` | none | 5.16 |
| R27.3 | `PATCH`, `DELETE /api/companies/<id>` | none | 5.16 |
| R27.4 | `PATCH /api/boards/<id>` | none | 5.4, 5.16 |
| R27.5 | companies routes | `/companies` | 6.1 |
| R28.1 | none | `/help` | 6.1 |
| R29.1 | `PATCH /api/users/me/password` | none | 5.13 |
| R29.2 | `PATCH /api/users/me/password` | none | 5.13 |
| R29.3 | `PATCH /api/users/me/password` | `/settings` | 6.1 |
| R30.1 | `GET /api/search` | none | 5.17 |
| R30.2 | `GET /api/search` | none | 5.17 |
| R30.3 | `GET /api/search` | `SearchPalette` in `BaseModal` | 6.8 |
| R31.1 | none | `/boards/[id]` Filter menu | 6.11 |
| R31.2 | none | `useDragAndDrop` | 6.11 |
| R32.1 | `GET /api/boards`, `GET /api/activity` | `Sidebar` | 6.8 |
| R32.2 | none | `Sidebar` drawer | 6.8 |
| R32.3 | none | `Header` | 6.8 |
| R32.4 | none | `app/layout.tsx` | 6.8 |
| R33.1 | none | `app/globals.css` (`@theme`), `lib/theme.ts` | 6.9, FE-17 |
| R33.2 | none | `useDragAndDrop` | 6.10, FE-18 |
| R33.3 | `PATCH /api/cards/<id>/position` | `CardDetailModal` Status, `useDragAndDrop` | 6.10 |
| R33.4 | `PATCH /api/cards/<id>/position` | `useDragAndDrop` | 6.10 |
| R33.5 | none | `KanbanColumn`, `CardItem` | 6.10 |
| R33.6 | none | `usePrefersReducedMotion` | 6.10, FE-18 |
