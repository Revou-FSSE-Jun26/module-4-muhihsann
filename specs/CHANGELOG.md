# RevoTask: Spec and Guideline CHANGELOG

This file records every refinement round on AI-generated specs and guidelines. Each entry shows what the AI produced (**Before**), what I changed it to (**After**), the prompt or review that triggered the change, and why it matters.

Format: entries are grouped by round, newest round last. Entry IDs (C-01, ...) are referenced from commit messages.

---

## Round 1: Guidelines own the reasoning (2026-11-12)

**Trigger prompt:** "Make sure all the wording shows it isn't based on what was required, and reads like I am steering the whole project."

**Review finding:** The first draft of the guidelines justified several rules by pointing to the assignment ("the rubric checks", "the assignment requires"). A guideline like that tells the AI *what is graded*, not *why the rule is right for RevoTask*. That makes it a weak steering input, because the AI cannot apply the reasoning to cases the rule does not mention.

### C-01: FE-05 rationale (`guidelines/frontend.md`)

**Before**
> Consistent look, one place for focus and disabled styles, and the rubric checks that My Tasks and Profile use `BaseButton`.

**After**
> Consistent look, one place for focus and disabled styles, and I want every page, including My Tasks and Profile, to look and behave the same.

**Why:** The rule now states the product reason (consistency), so it also applies to pages the rule does not name.

### C-02: FE-08, FE-14, DB-01, DB-11, BE-10 rationales (same pattern, 5 rules)

**Before** (examples)
> The E2E suite covers unauthenticated redirect and post-logout redirect. *(FE-08)*
> `waitForTimeout` is banned by the project rules. *(FE-14)*
> The assignment also requires analytics to be computed with joins. *(DB-11)*

**After**
> A signed-out user must never see another user's data, and I want the redirect behaviour to be the same on every protected page so it can be tested once and trusted. *(FE-08)*
> I do not allow `waitForTimeout` anywhere in this project, because it hides timing bugs instead of fixing them. *(FE-14)*
> I want the database to do the counting, so the service layer stays small and fast. *(DB-11)*

**Why:** Every rationale now explains a technical or product reason. I checked for any remaining references to the assignment with a search for `rubric|assignment|required by|project rules`, which found 0 matches after the change (8 before).

---

## Round 2: Requirements cross-checked against guidelines (2026-11-12)

**Trigger:** After Kiro generated `requirements.md`, I reviewed it against the three guideline files. I searched each guideline for the rules the new requirements depend on. Four contradictions came up. Each would have made the AI generate code that satisfied one document and broke the other.

### C-03: Who can see analytics and rename/delete a board (`guidelines/backend.md` BE-09)

**Before**
> Boards, columns, cards, and analytics require the user to be a board member. Admin-only actions (managing members) require the `admin` role on that board.

**After**
> Reading a board, and managing its columns, cards, and comments, require the user to be a board member. Renaming or deleting a board, managing members, and viewing analytics require the `admin` role on that board.

**Why:** Requirements R4.5 and R11.5 make board rename/delete and analytics admin-only, matching the Board administrator role in the brief. The old guideline would have let any member see analytics.

### C-04: Unread count in the notifications response (`guidelines/backend.md` BE-11)

**Before**
> returns `{"data": {"items": [...], "page": n, "per_page": n, "total": n}}`.

**After**
> returns `{"data": {"items": [...], "page": n, "per_page": n, "total": n, "unread_count": n}}`. `unread_count` covers all of the user's unread notifications, not just the current page.

**Why:** R10.6 needs the bell to show the total unread count. Without this field the frontend would only count unread items on page 1, and the badge would be wrong for users with more than 20 notifications.

### C-05: Add-member form inside `BaseModal` (`guidelines/frontend.md` FE-06)

**Before**
> Create-board, add-column, add-card, and `CardDetailModal` render inside `BaseModal`.

**After**
> Create-board, add-column, add-card, add-member, and `CardDetailModal` render inside `BaseModal`.

**Why:** R12 adds member management, and R18.3 says every form uses `BaseModal`. The guideline listed forms explicitly, so the AI would have treated the add-member form as an exception.

### C-06: Order value for the first row (`guidelines/database.md` DB-03, `specs/requirements.md` R6.1, R7.1)

**Before**
> New rows are appended at `max(order) + 1024`.
>
> *(R6.1)* create the column at the end of the board (`order` = current maximum + 1024) and return 201.

**After**
> New rows are appended at `max(order) + 1024`, and the first row in an empty column or board gets `1024`.
>
> *(R6.1)* create the column at the end of the board (`order` = current maximum + 1024, or 1024 for the first column) and return 201. *(R7.1 changed the same way for cards.)*

**Why:** `max(order)` is `NULL` on an empty column. Generated code would either crash on `None + 1024` or quietly use `0`, and `0` breaks the "order is a positive float" rule (DB-08, R8.2).

---

## Round 3: Design review against the database guideline (2026-11-12)

**Trigger:** While Kiro was drafting the data model and board-loading query for `design.md`, I checked its code against the examples in `guidelines/database.md`. The steering file loads these examples into every Python task, so a wrong example gets copied into generated code. Two examples would have produced bugs.

### C-07: Model name `Column` clashes with `db.Column` (`guidelines/database.md` DB-11, DB-12)

**Before**
```python
rows = (db.session.query(Column.id, Column.name, func.count(Card.id))
        .outerjoin(Card, and_(Card.column_id == Column.id, Card.deleted_at.is_(None)))
        .filter(Column.board_id == board_id, Column.deleted_at.is_(None))
        .group_by(Column.id, Column.name)
```

**After**
```python
rows = (db.session.query(BoardColumn.id, BoardColumn.name, func.count(Card.id))
        .outerjoin(Card, and_(Card.column_id == BoardColumn.id, Card.deleted_at.is_(None)))
        .filter(BoardColumn.board_id == board_id, BoardColumn.deleted_at.is_(None))
        .group_by(BoardColumn.id, BoardColumn.name)
```

**Why:** Every model file already uses `db.Column(...)`, and analytics code often imports `sqlalchemy.Column` too. A model class also named `Column` would shadow one of them, and the result is a confusing `TypeError` at import time. `design.md` 3.4 now names the model `BoardColumn` (table `columns`), and the guideline examples match.

### C-08: Eager loading returned soft-deleted rows (`guidelines/database.md` DB-12)

**Before**
> **Rule:** Loading a board with columns and cards uses `selectinload` (or `joinedload`) in one query path.
```python
board = (Board.active()
         .options(selectinload(Board.columns).selectinload(Column.cards))
         .filter_by(id=board_id).first())
```

**After**
> **Rule:** Loading a board with columns and cards uses `selectinload` in one query path. The eager load also applies the DB-05 soft-delete filter to the children with `with_loader_criteria`, and the relationships declare `order_by=<Model>.order`.
```python
board = (Board.active()
         .options(
             selectinload(Board.columns).selectinload(BoardColumn.cards),
             with_loader_criteria(BoardColumn, BoardColumn.deleted_at.is_(None)),
             with_loader_criteria(Card, Card.deleted_at.is_(None)),
         )
         .filter_by(id=board_id).first())
```

**Why:** `Board.active()` filters only the board. `selectinload` loads every child row, including deleted ones. The old example contradicted DB-05 and would have shown deleted columns and cards again on the board (breaking R5.1). The new rule also fixes the sort order of the children, so R5.1 holds without extra sorting in Python.

---

## Round 4: Guideline corrected during backend foundation (2026-11-12)

**Trigger:** While generating `app/errors.py` (task 2), Kiro followed BE-05 literally and named the 400 exception `ValidationError`. In review I saw that the same file also imports `marshmallow.ValidationError` for the schema handler. Following the guideline would have meant two classes with the same name in one module.

### C-09: Exception names in BE-05 (`guidelines/backend.md`, `specs/design.md` section 2)

**Before**
> **Rule:** Services raise `NotFoundError`, `ForbiddenError`, `ConflictError`, or `ValidationError` (defined in `app/errors.py`).

**After**
> **Rule:** Services raise `BadRequestError`, `NotFoundError`, `ForbiddenError`, or `ConflictError` (defined in `app/errors.py`). Do not name an app exception `ValidationError`, because it clashes with `marshmallow.ValidationError`, which has its own 400 handler.

**Why:** If a service did `from app.errors import ValidationError` in a file that also used Marshmallow, one import would silently shadow the other. The wrong 400 handler would run, and the per-field `details` from R1.3 would disappear. The guideline now names the class and says why. `errors.py` imports Marshmallow's class as `SchemaValidationError` to make the difference visible.

---

## Round 5: Auth and Users review (2026-11-12)

**Trigger:** I reviewed the generated `auth/service.py` and `users/service.py` against `database.md`. Both email-uniqueness checks use `User.query` instead of `User.active()`, which breaks DB-05 as written. On a closer look the code was right and the guideline was incomplete.

### C-10: Uniqueness checks and soft delete (`guidelines/database.md` DB-05)

**Before**
> **Rule:** Every query on a soft-deletable model filters `deleted_at.is_(None)`. Use the model's `active()` classmethod instead of hand-writing the filter. Hard `DELETE` is only allowed in test teardown.

**After**
> ...Hard `DELETE` is only allowed in test teardown. One exception: a check that mirrors a database unique constraint (such as "is this email taken?") queries all rows with `Model.query`, because the constraint covers soft-deleted rows too. Mark the line with a comment that says so.

**Why:** `users.email` has a unique index over every row, including soft-deleted ones. If the "email taken?" check used `active()`, a soft-deleted user's email would look free, the insert would hit the unique index, and the request would fail with a 500 instead of a clean 409 (R1.2, R15.4). Without the exception, the next AI pass would "fix" correct code back into that bug.

### C-11: 401 from services (`guidelines/backend.md` BE-05)

**Before**
> Services raise `BadRequestError`, `NotFoundError`, `ForbiddenError`, or `ConflictError`.

**After**
> Services raise `BadRequestError`, `UnauthorizedError`, `NotFoundError`, `ForbiddenError`, or `ConflictError`.

**Why:** A wrong password (R2.2) is decided in the login service, not by `@jwt_required`. With no 401 exception on the list, generated code would either build a response inside the service (breaking BE-05) or raise `ForbiddenError` and return 403, which tells the frontend "you're logged in but not allowed" instead of "log in again".

---

## Round 6: Design aligned with BE-02 during the Boards blueprint (2026-11-13)

**Trigger:** While generating the Boards routes, Kiro followed BE-02 (the route loads the schema first, then calls the service). That contradicted `design.md` 5.11, which said the request body is validated *after* the permission check. The guideline is the standard, so I changed the design to match it, not the code.

### C-12: Order of checks (`specs/design.md` 5.11)

**Before**
> Order of checks: 401 (token) → 404 (row missing or deleted) → 403 (membership, role, or ownership) → 400 (body). The body is validated after the permission check, so a user who is not a member learns nothing about field rules on that board.

**After**
> Order of checks: 401 (token) → 400 (body, validated by the route's schema) → 404 (row missing or deleted) → 403 (membership, role, or ownership). Routes validate before calling the service (BE-02). Field rules are already public in this document, so validating first reveals nothing about a board to a non-member.

**Why:** Validating after the permission check would mean either passing raw JSON into services (breaking BE-06, "never read raw dict keys in services") or splitting each route into check, validate, act (breaking BE-02's one-service-call rule). The original reason for the late check doesn't hold up: validation rules are the same for every board and are documented, so a 400 leaks nothing. Tests now expect a non-member who sends a bad body to get 400, and a non-member who sends a valid body to get 403.

---

## Round 7: Notifications guideline aligned with the requirements (2026-11-13)

**Trigger:** While building the Cards blueprint, I found that BE-11 lists a "moved" notification that R10.1, design 3.4, and the database check constraint do not allow. Requirements come before guidelines, so I asked myself (project owner) whether to add the event or drop it from the guideline. I chose to drop it: R10.1 never asked for it, and a notification on every drag would make the bell noisy. While editing BE-11 I also re-read its example, and it had a bug.

### C-13: BE-11 events and the `notify()` example (`guidelines/backend.md` BE-11)

**Before**
> **Rule:** Notification rows are created by a helper `notification_service.notify(user_id, type, message, card_id)`, called from the card and comment services (assigned, commented, moved).
```python
notification_service.notify(card.assignee_id, "card_assigned", f"You were assigned {card.title}", card.id)
```

**After**
> **Rule:** Notification rows are created only by `notify(user_id, type_, message, board_id=None, card_id=None, actor_id=None)` in `app/blueprints/notifications/service.py`. The card, comment, and board-membership services call it for the three events in R10.1: a card is assigned, a card gets a comment, a user is added to a board. Pass `board_id`, `card_id`, and `actor_id` by keyword. `notify()` skips the call when `user_id == actor_id`, so nobody is notified about their own action.
```python
notify(card.assignee_id, CARD_ASSIGNED, f"{actor.name} assigned you to {card.title}",
       board_id=column.board_id, card_id=card.id, actor_id=actor.id)
```

**Why:**
- **"moved" removed.** Following the old rule would have meant a `card_moved` type the database rejects (`ck_notifications_type`), so the first drag-and-drop would fail with a 500.
- **Board membership added.** R10.1 also requires a notification when someone is added to a board, and the old rule only named the card and comment services. The AI would have treated member-added notifications as out of scope.
- **The example passed `card.id` as the 4th positional argument.** In the real helper the 4th parameter is `board_id`, so copying the example stores the card id in `board_id`, and the frontend links the notification to a board that doesn't exist. The example now uses keywords, which the rule also requires.
- **`actor_id` documented.** Without it, generated code notifies people about their own actions. Tests cover this: `test_create_card_assigned_to_self_sends_no_notification` and `test_author_commenting_on_own_card_gets_no_notification`.
