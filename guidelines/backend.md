# RevoTask Backend Guidelines

Scope: Flask app structure, blueprints, routes, services, schemas, auth, errors, config, and pytest.
Out of scope: model/column/migration rules (see `database.md`) and UI code (see `frontend.md`).

Every guideline has three parts: **Rule**, **Rationale**, **Example**.
IDs (BE-01, ...) are used by the violation report.

---

## BE-01: One blueprint per feature with three fixed files

**Rule:** Each feature lives in `app/blueprints/<feature>/` with exactly `routes.py`, `service.py`, `schema.py`, and `__init__.py`. The features are auth, boards, columns, cards, comments, notifications, analytics, and users, plus activity, notes, companies, and search. A new feature gets its own folder with all four files; its routes never go into an unrelated blueprint.

**Rationale:** A fixed layout makes every feature predictable for both humans and AI, and lets me trace any task in `tasks.md` to the file that implements it.

**Example:**
```
app/blueprints/cards/
  __init__.py   # cards_bp = Blueprint("cards", __name__)
  routes.py     # HTTP only
  service.py    # business logic and queries
  schema.py     # Marshmallow schemas
```

---

## BE-02: Routes are thin, services own the logic

**Rule:** A route function does four things only: parse and validate input via a schema, call one service function, serialize the result, return the envelope. No queries, no business rules, and no `db.session` calls in `routes.py`.

**Rationale:** Services can be unit-tested without HTTP, and routes stay short enough to review at a glance.

**Example:**
```python
# routes.py
@cards_bp.patch("/cards/<card_id>/position")
@jwt_required()
def move_card(card_id):
    payload = CardPositionSchema().load(request.get_json() or {})
    card = card_service.move_card(card_id, get_jwt_identity(), payload)
    return success(CardSchema().dump(card))
```

---

## BE-03: Every response uses the `{ "data": ... }` / `{ "error": "..." }` envelope

**Rule:** Success returns `{"data": <payload>}`. Failure returns `{"error": "<message>"}`, plus an optional `"details"` object for validation errors. Use the helpers `success(data, status=200)` and `error(message, status)` from `app/utils/responses.py`. Never call bare `jsonify` for API payloads.

**Rationale:** The frontend `apiClient` unwraps one known shape. Mixed shapes force defensive code in every caller.

**Example:**
```python
def success(data, status=200):
    return jsonify({"data": data}), status

def error(message, status, details=None):
    body = {"error": message}
    if details:
        body["details"] = details
    return jsonify(body), status
```

---

## BE-04: Use the correct HTTP status for each outcome

**Rule:**

| Case | Status |
|---|---|
| Created | 201 |
| Validation failure, missing field | 400 |
| Missing or invalid token | 401 |
| Authenticated but not allowed (not owner, not member) | 403 |
| Not found, or soft-deleted | 404 |
| Duplicate (email already registered) | 409 |

**Rationale:** The frontend `useErrorHandler` maps codes to toasts, and the comments tests assert 201, 400, 401, and 403.

**Example:**
```python
if comment.user_id != user_id:
    raise ForbiddenError("Only the comment owner can edit this comment")
```

---

## BE-05: Raise typed exceptions in services, translate them once

**Rule:** Services raise `BadRequestError`, `UnauthorizedError`, `NotFoundError`, `ForbiddenError`, or `ConflictError` (defined in `app/errors.py`). Do not name an app exception `ValidationError`, because it clashes with `marshmallow.ValidationError`, which has its own 400 handler. One set of `@app.errorhandler` functions translates them into the envelope. Routes do not use `try/except` for these.

**Rationale:** Status mapping lives in one place and services stay free of Flask response code.

**Example:**
```python
@app.errorhandler(NotFoundError)
def handle_not_found(e):
    return error(str(e), 404)
```

---

## BE-06: Validate all input with Marshmallow before use

**Rule:** Every route that reads `request.get_json()` or `request.args` loads it through a Marshmallow schema. Use `unknown = RAISE`. Never read raw dict keys in routes or services. `CardPositionSchema` requires `column_id` as a UUID and `order` as a float strictly greater than 0.

**Rationale:** Schemas give consistent 400 errors and block mass-assignment of fields such as `id`, `user_id`, or `deleted_at`.

**Example:**
```python
class CardPositionSchema(Schema):
    class Meta:
        unknown = RAISE
    column_id = fields.UUID(required=True)
    order = fields.Float(required=True, validate=validate.Range(min=0, min_inclusive=False))
```

---

## BE-07: Separate input schemas from output schemas

**Rule:** Input schemas (`CardCreateSchema`, `CardUpdateSchema`) and output schemas (`CardSchema`) are distinct classes. Output schemas whitelist fields with `fields`/`only`. `password_hash` never appears in any output schema.

**Rationale:** Reusing one schema for both directions is how secrets leak and how clients overwrite server-owned fields.

**Example:**
```python
class UserSchema(Schema):
    id = fields.String(dump_only=True)
    name = fields.String()
    email = fields.Email()
    created_at = fields.DateTime(dump_only=True)
    # no password or password_hash field
```

---

## BE-08: JWT auth on everything except register, login, and health

**Rule:** All routes use `@jwt_required()` except `POST /api/auth/register`, `POST /api/auth/login`, and `GET /api/health`. The token identity is the user id string. Tokens expire after 24 hours, set via `JWT_ACCESS_TOKEN_EXPIRES`. The login response is `{"data": {"token": ..., "expires_in": ..., "user": {...}}}`.

**Rationale:** An explicit allow-list of public routes means a forgotten decorator is a clear bug, not a hidden default.

**Example:**
```python
app.config["JWT_ACCESS_TOKEN_EXPIRES"] = timedelta(hours=24)
access_token = create_access_token(identity=user.id)
```

---

## BE-09: Authorization is checked in the service, by ownership or membership

**Rule:** Services receive `user_id` and verify it before acting. A board membership has one of two roles: `admin` (shown as Admin) or `member` (shown as User). Any member may read the board, create and move cards, comment, log time, and write notes. Editing card details, deleting cards, managing columns, renaming or deleting the board, managing members, and viewing analytics require `admin`. The full matrix is in `design.md` 5.11. Comment edit and delete require `comment.user_id == user_id`. Never trust an owner id from the request body.

**Rationale:** A valid token proves identity, not permission. Without this check any user can read any board by guessing a UUID.

**Example:**
```python
def delete_card(card_id, user_id):
    card, column, _ = require_card_member(card_id, user_id)  # 404, or 403 if not a member
    require_admin(column.board_id, user_id)                  # 403 for the User role
    card.soft_delete()
```

---

## BE-10: Hash passwords, never log or return secrets

**Rule:** Registration and login go through `User.set_password` / `User.check_password` (see DB-09). Login returns the same 401 message `"Invalid email or password"` for unknown email and wrong password. `PATCH /api/users/me` accepts only `name` and `email`, and a `password` key is rejected with 400 by the schema.

**Rationale:** Distinct messages enable account enumeration. I want password changes to go through a dedicated flow later, so a strict schema keeps the profile endpoint from changing passwords by accident.

**Example:**
```python
class UserUpdateSchema(Schema):
    class Meta:
        unknown = RAISE   # "password" -> 400
    name = fields.String(validate=validate.Length(min=1, max=100))
    email = fields.Email()
```

---

## BE-11: Notifications are created by services, not routes

**Rule:** Notification rows are created only by `notify(user_id, type_, message, board_id=None, card_id=None, actor_id=None)` in `app/blueprints/notifications/service.py`. The card, comment, and board-membership services call it for the three events in R10.1: a card is assigned, a card gets a comment, a user is added to a board. Pass `board_id`, `card_id`, and `actor_id` by keyword. `notify()` skips the call when `user_id == actor_id`, so nobody is notified about their own action. `GET /api/notifications` takes `page` (default 1) and `per_page` (default 20, max 100) and returns `{"data": {"items": [...], "page": n, "per_page": n, "total": n, "unread_count": n}}`. `unread_count` covers all of the user's unread notifications, not just the current page.

**Rationale:** Business events trigger notifications regardless of which route fired them. Capping `per_page` protects the 30 s polling path.

**Example:**
```python
notify(card.assignee_id, CARD_ASSIGNED, f"{actor.name} assigned you to {card.title}",
       board_id=column.board_id, card_id=card.id, actor_id=actor.id)
```

---

## BE-12: Configuration comes from the environment only

**Rule:** All secrets and URLs (`DATABASE_URL`, `JWT_SECRET_KEY`, `SECRET_KEY`, `CORS_ORIGINS`, `FLASK_ENV`) are read from environment variables via `python-dotenv` in `config.py`. No hard-coded fallbacks for secrets. Real `.env` files are git-ignored, and `.env.example` lists every variable with placeholder values.

**Rationale:** Prevents leaked credentials and lets the deployed API (Render) and local dev differ only by env.

**Example:**
```python
class Config:
    SECRET_KEY = os.environ["SECRET_KEY"]
    JWT_SECRET_KEY = os.environ["JWT_SECRET_KEY"]
    CORS_ORIGINS = os.environ.get("CORS_ORIGINS", "").split(",")
```

---

## BE-13: CORS is an explicit allow-list

**Rule:** Flask-CORS is configured with `origins=CORS_ORIGINS` for `/api/*`. Never use `"*"` in production. The Vercel URL and `http://localhost:3000` are listed explicitly.

**Rationale:** The API uses bearer tokens from a browser, so open origins increase the attack surface.

**Example:**
```python
CORS(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}})
```

---

## BE-14: Application factory and extensions module

**Rule:** The app is created by `create_app(config_name)` in `app/__init__.py`. Extensions (`db`, `migrate`, `jwt`) are instantiated in `app/extensions.py` and bound with `init_app`. Blueprints are registered under the `/api` prefix inside the factory. Production runs `gunicorn "app:create_app()"`.

**Rationale:** Tests need a fresh app per run, and Gunicorn needs an importable entry point.

**Example:**
```python
def create_app(config_name="development"):
    app = Flask(__name__)
    app.config.from_object(CONFIG[config_name])
    db.init_app(app); migrate.init_app(app, db); jwt.init_app(app)
    app.register_blueprint(cards_bp, url_prefix="/api")
    return app
```

---

## BE-15: Every blueprint has pytest coverage of its status codes

**Rule:** Each blueprint has a test file in `tests/` covering the success path and each documented error status. Comments tests must cover 201, 400 (missing `content`), 401 (no token), and 403 (editing someone else's comment). Tests use fixtures from `conftest.py` and never call the network.

**Rationale:** The status table in BE-04 is a contract. Tests keep it from drifting.

**Example:**
```python
def test_edit_comment_not_owner_returns_403(client, other_user_headers, comment):
    res = client.patch(f"/api/comments/{comment.id}", json={"content": "x"}, headers=other_user_headers)
    assert res.status_code == 403
    assert "error" in res.get_json()
```
