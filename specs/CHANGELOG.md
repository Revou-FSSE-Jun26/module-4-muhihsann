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

---

## Round 8: Roles, real pages, and design decisions from the UI mock (2026-11-13)

**Trigger:** Before starting the frontend, I reviewed a clickable mock of the UI (based on my two reference screenshots) and made decisions: two board roles (Admin with full access, User who can only add and move cards), real pages for every sidebar item, time tracking, and new card details. I wrote them into the specs and guidelines before generating any code for them. New guidelines added in this round: FE-17 (Iris tokens), FE-18 (motion), FE-19 (icons), FE-20 (role-aware UI), DB-14 (per-board counters).

### C-14: Board roles (`guidelines/backend.md` BE-09)

**Before**
> Reading a board, and managing its columns, cards, and comments, require the user to be a board member. Renaming or deleting a board, managing members, and viewing analytics require the `admin` role on that board.

**After**
> A board membership has one of two roles: `admin` (shown as Admin) or `member` (shown as User). Any member may read the board, create and move cards, comment, log time, and write notes. Editing card details, deleting cards, managing columns, renaming or deleting the board, managing members, and viewing analytics require `admin`. The full matrix is in `design.md` 5.11.

**Why:** I want Users to add and move work but not change or remove it. Comments and time stay open to Users because the brief has board members collaborating through comments, and comment edit and delete stay author-only for everyone (R9.7).

### C-15: BE-09's example broke DB-05 (`guidelines/backend.md` BE-09)

**Before**
```python
def get_board_for_user(board_id, user_id):
    member = BoardMember.query.filter_by(board_id=board_id, user_id=user_id).first()
    if not member:
        raise ForbiddenError("You are not a member of this board")
```

**After**
```python
def delete_card(card_id, user_id):
    card, column, _ = require_card_member(card_id, user_id)  # 404, or 403 if not a member
    require_admin(column.board_id, user_id)                  # 403 for the User role
    card.soft_delete()
```

**Why:** While rewriting BE-09 I noticed its example used `BoardMember.query` without the soft-delete filter. Copied as is, a removed member would still pass the check. The new example uses the real helpers (which start from `active()`) and shows the role check this round adds.

### C-16: Blueprint list (`guidelines/backend.md` BE-01)

**Before**
> The eight features are auth, boards, columns, cards, comments, notifications, analytics, and users.

**After**
> The features are auth, boards, columns, cards, comments, notifications, analytics, and users, plus activity, notes, companies, and search. A new feature gets its own folder with all four files; its routes never go into an unrelated blueprint.

**Why:** With a closed list of eight, the AI would put note or company routes into the boards blueprint to "follow" BE-01, and that blueprint would grow without limit.

### C-17: Column and card permissions (`specs/requirements.md` R6, R7)

**Before**
> R6.1 WHEN a member sends a name to `POST /api/boards/<id>/columns` ...
> R7.2 WHEN a member sends changes to `PATCH /api/cards/<id>` THE SYSTEM SHALL update title, description, priority, assignee, or completion ...
> R7.5 WHEN a member calls `DELETE /api/cards/<id>` ...

**After**
> R6.1 WHEN an admin sends a name to `POST /api/boards/<id>/columns` ... (R6.2, R6.3, R6.4, and R6.6 changed the same way)
> R7.2 WHEN an admin sends changes to `PATCH /api/cards/<id>` THE SYSTEM SHALL update title, description, priority, due date, assignee, or completion ...
> R7.5 WHEN an admin calls `DELETE /api/cards/<id>` ...

**Why:** The old criteria let any member delete cards and columns, which contradicts the new role rule. The 403 cases are in R19.3 and R19.4, so each acceptance criterion still has one owner.

### C-18: Roles in the project brief (`specs/project-brief.md`)

**Before**
> **Board member**: View the board. Create, rename, reorder, and delete columns. Create, edit, move, and delete cards. ...

**After**
> **Board member** (shown as **User**): View the board. Create cards and move them between columns. Comment on cards and edit or delete their own comments. Log time. Write board notes. ... Cannot edit card details, delete cards, or change columns.

**Why:** The brief is the first thing a reviewer reads. It has to describe the same permissions as BE-09 and R19.

### C-19: Password change moved into scope (`specs/project-brief.md`, out of scope)

**Before**
> - Password reset and password change.

**After**
> - Password reset by email. Changing a known password is in scope (R29).

**Why:** Settings is now a real page, and changing your password is its main job. BE-10 already planned "a dedicated flow later", and R29 is that flow, through `PATCH /api/users/me/password`. `PATCH /api/users/me` still rejects a `password` field.

### C-20: Lists of modals and protected pages (`guidelines/frontend.md` FE-06, FE-08)

**Before**
> FE-06: Create-board, add-column, add-card, add-member, and `CardDetailModal` render inside `BaseModal`.
> FE-08: Unauthenticated users on protected pages (`/`, `/boards/*`, `/my-tasks`, `/profile`) are redirected to `/login`.

**After**
> FE-06: Create-board, add-column, add-card, add-member, note, and company forms, the search palette, and `CardDetailModal` render inside `BaseModal`.
> FE-08: ... (`/`, `/boards/*`, `/my-tasks`, `/profile`, `/activity`, `/calendar`, `/notes`, `/companies`, `/help`, `/settings`) ...

**Why:** Both rules list items explicitly, so anything left out looks like an exception. A missing page in FE-08 would ship unprotected.

### C-21: Dashboard date widget removed (UI mock, `specs/design.md` 6.8)

**Before**
> Stats row: five stat cards plus a calendar strip at the top right. Its icon opened a month view, clicking a day listed what was due, and arrows moved through the days.

**After**
> Stats row: five stat cards only. The month view is reached from Calendar in the sidebar and the Calendar tab on the board.

**Why:** In review I counted three ways into the same calendar. I first made the strip read-only, then removed it: a widget that only shows today's date takes space from the stats.

### C-22: Colour scheme and full-screen layout (UI mock, `specs/design.md` 6.8, 6.9)

**Before**
> The app floated as a rounded card on a blue-violet gradient, in the vivid violet of reference screenshot 1 (`#7b3ff7`).

**After**
> The app fills the window with no outer margin, and the sidebar stays in view. Brand colour is Iris (`#6366f1` to `#4338ca`), with column and priority colours unchanged.

**Why:** I compared five palettes (Violet, Iris, Ocean, Lagoon, Plum) on the real layout. Iris keeps the purple family of the reference but is calmer over long sessions, and white button text passes 4.5:1. The floating card wasted screen space on a tool used all day.

---

## Round 9: Deployment target changed (2026-11-28)

**Trigger:** My Railway trial had expired when it was time to deploy the API (task 11). I compared free hosts and deployed the API to Render and the database to Supabase. The first deploy failed twice on the database connection. Both causes were in how the Supabase string was chosen, not in the code, and they are now written into the design so the next deploy does not repeat them.

### C-23: Deployment platforms (`specs/design.md` 8, `specs/project-brief.md` tech stack, `specs/tasks.md` 11)

**Before**
> | API | Railway | `backend/` | `pip install -r requirements.txt` | `flask db upgrade && gunicorn ...` |
> | Database | Railway PostgreSQL | none | none | `DATABASE_URL` injected into the API service |

**After**
> | API | Render (free web service) | `backend/` | `pip install -r requirements.txt` | `flask db upgrade && gunicorn ...` |
> | Database | Supabase PostgreSQL (free) | none | none | Session pooler string set as `DATABASE_URL` on Render |
>
> - **Supabase connection:** use the **Session pooler** string (`…pooler.supabase.com:5432`, user `postgres.<project-ref>`). The Direct string is IPv6 only, and Render connects over IPv4. The Transaction pooler (port 6543) breaks prepared statements.

**Why:** Render's free plan runs the same build and start commands, so no code changed. I did not use Render's own free PostgreSQL, because it is deleted after 30 days. The Supabase rules come from the two failed deploys recorded in `docs/deployment-notes.md`: the Direct string gave `Network is unreachable` (IPv6), and a Session pooler host with the plain `postgres` user gave `password authentication failed`. Guideline rationales that named Railway (BE-12, DB-10, DB-13) now say "production" or "Render", because the rule is the same on any host.

---

## Round 10: Frontend setup checked against current tool versions (2026-11-28)

**Trigger:** Before scaffolding the frontend (task 15), I checked the current versions of every frontend package. Next.js 16 and Tailwind 4 had both changed something the specs assumed, and the specs had been written from older conventions. Following the specs as written would have produced a deprecation warning on every build and a config file Tailwind no longer reads.

### C-24: Next.js 16 renamed Middleware to Proxy (`specs/design.md` 1, 2, 6.2, 9; `specs/tasks.md` 17)

**Before**
> - **Redirects.** `middleware.ts` matches `/`, `/boards/:path*`, `/my-tasks`, and `/profile`. With no cookie it redirects to `/login`.

**After**
> - **Redirects.** `proxy.ts` matches `/`, `/boards/:path*`, `/my-tasks`, `/profile`, `/activity`, `/calendar`, `/notes`, `/companies`, `/help`, and `/settings` (the protected pages in R3.1). With no cookie it redirects to `/login`.

**Why:** Next.js 16 renamed the `middleware` file convention to `proxy`. The old name still runs but is deprecated. While editing the line I also saw that it listed only the four original pages. Round 8 added six protected pages to R3.1 and FE-08 but not to this line, so a `proxy.ts` written from the design would have left Activity, Calendar, Notes, Companies, Help, and Settings reachable without a session. The scaffold also enabled Next.js 16's Cache Components by default; I turned it off in `next.config.ts`, because the design's pages read the auth cookie and fetch with `cache: "no-store"`, which Cache Components rejects without extra `<Suspense>` boundaries.

### C-25: Tailwind 4 is configured in CSS (`guidelines/frontend.md` FE-17, `specs/design.md` 9, `specs/tasks.md` 48)

**Before**
> **Rule:** The brand colour is the `brand` scale in `tailwind.config.ts` (Iris: ...) and the `bg-brand-gradient` utility (`#6366f1` to `#4338ca`).

**After**
> **Rule:** The brand colour is the `brand` scale defined with `@theme` in `app/globals.css` (Iris: ...) and the `bg-brand-gradient` utility (`#6366f1` to `#4338ca`, an `@utility` in the same file). Tailwind 4 has no JavaScript config file.

**Why:** Tailwind 4 moved theme configuration into CSS. A `tailwind.config.ts` written to follow the old rule would be ignored, the `brand-*` classes would not exist, and every brand-coloured element would render unstyled with no build error. The rule's intent (one place for brand colours, no hex values in components) is unchanged; only the location moved.

---

## Round 11: Frontend foundation review (2026-11-28)

**Trigger:** I reviewed the API client, `AuthContext`, the hooks, and the shared components (tasks 16, 18, 19.1–19.3) against design 6.2, 6.4, and 6.5 before writing the pages that depend on them. Following the design as written would have caused one infinite redirect, one hydration mismatch, a wrong-password message replaced by "session expired", and two contradictions inside the specs.

### C-26: A rejected token goes through `/logout`, not straight to `/login` (`specs/design.md` 2, 6.2; `specs/tasks.md` 17, 23.1)

**Before**
> **Server-side 401.** If a Server Component fetch throws `ApiError` 401 (for example an expired token), the page calls `redirect("/login")`.

**After**
> **Server-side 401.** Server Components fetch through `serverApi()` (`lib/serverAuth.ts`). With no session it calls `redirect("/login")`. If the API rejects the token with 401, it calls `redirect("/logout")`: the route handler `app/logout/route.ts` deletes both cookies and then redirects to `/login`. Nothing links to `/logout` with `<Link>`, because Next.js prefetches links.

**Why:** `proxy.ts` sends anyone who has a token cookie away from `/login` to `/` (6.2 Redirects). When the API rejects that token, for example after `JWT_SECRET_KEY` is rotated, the cookie is still there. `/` would redirect to `/login`, `/login` would redirect back to `/`, and the browser would stop with "too many redirects". A Server Component can't delete cookies, so a route handler has to clear them before the redirect. I also made `getServerSession()` treat a token whose `exp` has passed as no session, so the common case (a token older than 24 hours) never reaches the API at all.

### C-27: The user object is stored in a cookie, not `localStorage` (`specs/design.md` 6.2, 9 R3.5)

**Before**
> **Storage.** The token is kept in `AuthContext` state and mirrored to a `revotask_token` cookie so that `proxy.ts` and Server Components can read it. The user object goes to `localStorage` so a reload restores it without an extra request (R3.5).

**After**
> **Storage.** The token is kept in `AuthContext` state and mirrored to a `revotask_token` cookie so that `proxy.ts` and Server Components can read it. The user object `{ id, name, email, created_at }` goes to a second cookie, `revotask_user`, with the same max-age, so a reload restores it without an extra request (R3.5). The root layout reads both cookies with `getServerSession()` (`lib/serverAuth.ts`) and passes them to `AuthProvider`, so the server and the browser render the same signed-in header on the first paint. A token whose `exp` has passed counts as no session.

**Why:** The server can't read `localStorage`. With the user there, every page would render a signed-out header on the server, then swap in the name after hydration: a visible flash, and a React hydration-mismatch warning on every load. A second cookie with the same lifetime as the token lets the root layout render the name on the first paint. It holds only the fields `GET /api/users/me` already returns to this user, and no password field (BE-07).

### C-28: Badge colours match the Iris theme table (`specs/design.md` 6.5)

**Before**
> | `BaseBadge` | `color: "gray" \| "blue" \| "green" \| "yellow" \| "red"`, `children` | Always renders text. Priority mapping: low → green, medium → yellow, high → red. |

**After**
> | `BaseBadge` | `color: "gray" \| "blue" \| "green" \| "amber" \| "red" \| "brand"`, `icon?`, `children` | Always renders text; the icon is `aria-hidden`. Priority mapping from `priorityTone` (6.9): low → green, medium → amber, high → brand, urgent → red. |

**Why:** Design 6.5 and design 6.9 disagreed. 6.9 (written in round 8 with the Iris theme) maps high → brand and urgent → red; 6.5 predates the `urgent` priority and the Iris brand colour, so it had no colour for urgent and used red for high. Code generated from 6.5 would have shown High and Urgent cards in the same red. I kept 6.9, because it is the table FE-17 points to, and renamed `yellow` to `amber` to match the Tailwind palette the badge uses.

### C-29: A 401 while signed out is not a session expiry (`specs/design.md` 6.2, 6.4)

**Before**
> **Client-side 401.** `useErrorHandler` calls `logout()` and then redirects to `/login` (R3.3).

**After**
> **Client-side 401.** While signed in, `useErrorHandler` calls `logout()`, which redirects to `/login` (R3.3). While signed out (a wrong password on `/login`), it shows the server's message and stays on the page (R2.4).

**Why:** `POST /api/auth/login` answers a wrong password with 401. With the old rule, the login form would toast "Your session expired. Please log in again." to someone who never had a session, and R2.4 says a failed login shows the error on the page and stays there. The handler now looks at `isAuthenticated` first. While writing the code I had also reworded the 404 and network messages; I changed them back to the exact text in 6.4, since the design fixes the wording.

### C-30: The shared-component test task asked for class checks (`specs/tasks.md` 18.4)

**Before**
> - [ ] 18.4 `__tests__/shared.test.tsx`: variant classes, disabled while loading, modal closes on Escape, focus moves into the modal

**After**
> - [x] 18.4 `__tests__/components/*.test.tsx`: each variant found by role and name, disabled and `aria-busy` while loading, modal closes on Escape, backdrop, and Close, focus moves into the modal, Tab stays inside, focus returns to the trigger · Guidelines: FE-16

**Why:** FE-16 says component tests query by role or label, not by class. A test that asserts `bg-brand-gradient` breaks every time a style changes and proves nothing about what a user can do. The tests find each button by role and name and read its `data-variant`. I also split the single test file into one file per component, matching FE-15 (one component per file, predictable paths).

---

## Round 12: Login and register pages (2026-11-29)

**Trigger:** I built `/login`, `/register`, `proxy.ts`, and Logout (tasks 17, 20, 21), then ran the whole flow in Edge against the live API on Render. Two things in the design didn't hold up once a real person used the forms.

### C-31: A form that shows its error doesn't also toast it (`specs/design.md` 6.4)

**Before**
> `lib/toast.ts` exports `showSuccess`, `showError`, and `showLoading`, ...

**After**
> `handleError(error, { toast: false })` maps the message and still logs out on a signed-in 401, but shows no toast. Forms that already show the error on the page (under a field, or in a `FormAlert` above the submit button) pass it, so the user never reads the same message twice.

**Why:** R2.4 says a failed login shows the error on the page, and design 6.4 says every error becomes a toast. Doing both put "Invalid email or password" on the screen twice, once in the form and once at the bottom. The form copy is the one next to the field the user has to fix, so it stays, and the toast is skipped. Errors anywhere else still toast as before.

### C-32: Auth pages are Server Components that render a client form (`specs/design.md` 6.1)

**Before**
> | `/register` | `app/register/page.tsx` | Client | `POST /api/auth/register` | `RegisterForm`, `BaseButton` |
> | `/login` | `app/login/page.tsx` | Client | `POST /api/auth/login` | `LoginForm`, `BaseButton` |

**After**
> | `/register` | `app/register/page.tsx` | Server shell, Client form | `POST /api/auth/register` | `AuthShell`, `RegisterForm` (client), `TextField`, `BaseButton` |
> | `/login` | `app/login/page.tsx` | Server shell, Client form | `POST /api/auth/login` | `AuthShell`, `LoginForm` (client), `TextField`, `BaseButton` |

**Why:** FE-02 says pages are Server Components and only the parts that need state are Client Components. Only the form needs state, so the page stays on the server. That keeps the layout and the sample-board panel out of the browser bundle, and lets the page export its own `metadata` title, which a Client Component page can't.

### C-33: Design additions for the auth pages (`specs/design.md` 2, 6.4, 6.5)

**Before:** no shared input component; no notice for a slow first request.

**After:** `TextField` (6.5), `useSlowRequest` (6.4), `lib/validation.ts`, and `components/auth/` (2).

**Why:** Every later form (board, card, note, company, profile, password) needs the same labelled input with a linked error, so it belongs in `components/shared/` next to `BaseButton` (FE-05) instead of being rebuilt per form. The slow-request notice comes from the live test: the first request after Render's free server sleeps took 37 s, and a button spinning that long with no explanation looks broken. `lib/validation.ts` keeps the form limits next to each other and equal to the backend's `RegisterSchema` (name 1–100, password 8–128).

---

## Round 13: App shell (2026-11-29)

**Trigger:** I built the sidebar, the top bar, and the notification bell (tasks 49, 25, 19.5) and checked them in Edge as a demo user with two boards and three notifications on the live API.

### C-34: The shell is a route-group layout, not the root layout (`specs/design.md` 2, 6.1, 6.8; `specs/tasks.md` 22, 23)

**Before**
> `app/layout.tsx` wraps every page in `AuthProvider` and `<Toaster />`, and renders `Header` (logo, My Tasks and Profile links, `NotificationBell`, Logout) on authenticated pages.

**After**
> `app/layout.tsx` wraps every page in `AuthProvider` and `<Toaster />`. The signed-in pages live in the route group `app/(app)/`, so their files are `app/(app)/<route>/page.tsx`; a route group adds a layout without changing any URL. `app/(app)/layout.tsx` fetches the user's boards and the three newest activities on the server and renders `AppShell` (`Sidebar` + `Header`, section 6.8) around the page. `/login` and `/register` sit outside the group, so they have no shell.

**Why:** The root layout also wraps `/login` and `/register`, which must not show a sidebar. A route group gives the signed-in pages their own layout with no change to any URL, and that layout is a Server Component, so the boards and recent activity for the sidebar are fetched once on the server instead of after the page loads (FE-02). The file paths in tasks 22 and 23 now point into `app/(app)/`.

### C-35: Two shared controls for icon buttons and menu rows (`specs/design.md` 6.5)

**Before:** `components/shared/` had no icon-only button and no menu row.

**After:** `IconButton` (label required) and `MenuItem` (link or button).

**Why:** The bell, the menu button, and later the card and column menus are all icon-only buttons, and the bell and both sidebar menus are lists of rows. Without shared components each one would be a raw `<button className>`, which FE-05 rules out (see V-06). Requiring `label` on `IconButton` also means an icon-only control can't be written without an accessible name (FE-13).

### C-36: Four shell controls are wired with the forms they open (`specs/tasks.md` 22, 23, 49, 60)

**Before**
> - [ ] **49. App shell** ... ACs: R32.1, R32.2, R32.3, R32.4

**After**
> - [x] **49. App shell** — Search (task 60), New board (task 22), Create Task and member avatars (task 23) are wired where those forms are built.

**Why:** Search, New board, and Create Task each open a form that doesn't exist yet, and member avatars need the board page's member list. A button that does nothing tells the user the app is broken, so I left them out rather than ship dead controls, and added each one to the task that builds what it opens. R32 is complete when tasks 22, 23, and 60 are.

---

## Round 14: Dashboard (2026-11-29)

**Trigger:** I built the Dashboard (tasks 22, 50) and checked it in Edge against the live API: the five stat cards against `GET /api/users/me/stats`, and a board created through the form.

### C-37: The Dashboard fetches stats too, and shares one board request with the shell (`specs/design.md` 6.1, 6.3)

**Before**
> | `/` | `app/page.tsx` | **Server** | `GET /api/boards` | `BoardGrid`, `CreateBoardForm` in `BaseModal` |
>
> 5. Server-side calls use `cache: "no-store"` so boards are never served stale.

**After**
> | `/` | `app/(app)/page.tsx` | **Server** | `GET /api/users/me/stats`, `GET /api/boards` (in parallel) | `StatCards`, `BoardGrid`; `CreateBoardForm` in `BaseModal`, mounted once in `AppShell` |
>
> 5. Server-side calls use `cache: "no-store"` so boards are never served stale. `serverApi()` wraps the call in React's `cache()`, which lasts for one server render only: when the shell layout and the page both ask for `/api/boards`, the API is called once, and the next request fetches fresh data again.

**Why:** R22.3 puts the stat cards on `/`, but the page row only listed `GET /api/boards`. And since round 13 the shell layout also fetches `/api/boards`, so the Dashboard would have asked the slow free API for the same list twice on every load. React's `cache()` is scoped to a single render, so it removes the duplicate without serving stale boards, which the `no-store` rule exists to prevent.

### C-38: A dashed "add" button and a tile size for `BaseButton` (`specs/design.md` 6.5)

**Before**
> | `BaseButton` | `variant: "primary" \| "secondary" \| "destructive"`, `size?: "sm" \| "md" \| "lg"`, ...

**After**
> | `BaseButton` | `variant: "primary" \| "secondary" \| "destructive" \| "dashed"`, `size?: "sm" \| "md" \| "lg" \| "tile"`, ...

**Why:** The New board tile in the mock is a dashed placeholder the size of a board tile, and the board page needs the same look for Add card and Add column. Adding it to `BaseButton` keeps it in one place (FE-05, see V-07). I also moved the corner radius out of the button's base classes into each size. `cn()` joins classes without resolving conflicts, so a tile's `rounded-2xl` next to the base `rounded-[10px]` would have depended on CSS order, the same bug round 13 found with the login button's height.

---

## Round 15: Board page (2026-11-30)

**Trigger:** I built the Board page with drag-and-drop (tasks 19.4, 23, 51, part of 52) and tested it in Edge against the live API: a real native drag between columns, a reload to confirm the saved position, and a refused move (the API forced to fail) to watch the rollback.

### C-39: The board layout as built (`specs/design.md` 6.6, 2)

**Before**
> **Layout:** header row (board name, `SearchInput`, Add column, Members, Analytics for admins) above a horizontal scroller `flex gap-4 overflow-x-auto` holding `w-72 shrink-0` columns (FE-12). On mobile the header wraps and the columns scroll sideways.

**After**
> **Layout:** the board name, key, and your role, then `StatCards` (R22.3), then a toolbar (Filter, search, New) above a horizontal scroller `flex gap-3 overflow-x-auto` holding `w-72 shrink-0` columns (FE-12). Add column is a dashed tile after the last column, for Admins. Members and Analytics open from the board header (tasks 23.6, 23.7). On a phone the search takes the first toolbar row and the columns scroll sideways inside their own strip.

**Why:** The 6.6 layout came from the first design, before round 8 added the stat cards (R22.3), the priority Filter (R31), and the screenshot-1 toolbar. Building it showed three more things the design didn't say: where Add column goes (a tile after the last column, which is where you look when you want another one), how the column menu stays visible inside a sideways-scrolling board (it's portalled), and what a non-member sees (the not-found page, so a guessed board id isn't confirmed). I wrote all three into 6.6.

### C-40: Create Task off a board page (`specs/design.md` 6.8)

**Before**
> Create Task opens `AddCardForm` for the current board, or a board picker first on other pages.

**After**
> ... picking a board opens `/boards/<id>?new=card`, which starts with the form open. The board page tells the shell its members and its add-card action through `ShellContext.activeBoard` while it is open.

**Why:** The top bar belongs to the shell, but the add-card form needs the board's columns and members, which only the board page has. Passing them through the shell's context keeps one form, owned by the board, instead of a second copy in the top bar. The `?new=card` flag is removed from the URL once the form opens, so a reload doesn't reopen it.

### C-41: View tabs wait for their views (`specs/tasks.md` 52)

**Before**
> - [ ] **52. Board toolbar: view tabs and Filter**

**After**
> Filter is done. The Kanban / Timeline / Calendar tabs come with tasks 53 and 54, so no tab leads to an empty view.

**Why:** Same reason as C-36. Timeline and Calendar aren't built, and a tab that opens nothing looks broken.

---

## Round 16: Card details (2026-11-30)

**Trigger:** I built `CardDetailModal` with comments and time logging (tasks 24, 61) and checked it in Edge against the live API, as an Admin (Muhamad Ihsan) and as a User (Daniel Lim).

### C-42: "Move to column" became the Status field, and the whole card opens it (`specs/design.md` 6.6)

**Before**
> **Card click** opens `CardDetailModal`. **Keyboard path (FE-13):** the modal has a "Move to column" `<select>` that calls the same position endpoint, appending the card to the chosen column.

**After**
> **Card click** anywhere on the card opens `CardDetailModal`; the card's title is a button, so keyboard users Tab to it and press Enter. **Keyboard path (FE-13):** the modal's **Status** `<select>` (one option per column) calls the same position endpoint, appending the card to the chosen column; the card flies there (R33.3) and flies back if the save fails.

**Why:** In the modal the column is the card's status (Not Started, In Progress, ...), and R19.7 already calls the field Status, so the design now uses that name. The design didn't say how a keyboard user reaches the modal at all; a card is a drag source, not a button. I didn't make the whole card a button: Firefox won't start a drag from a `<button>`. The card opens on click, and its title is a real button for the keyboard.

### C-43: Stacked modals (`specs/design.md` 6.5)

**Before**
> | `BaseModal` | ... Full screen below `sm`, centered card above. |

**After**
> | `BaseModal` | ... Full screen below `sm`, centered card above. Modals stack: only the newest answers Escape and Tab, so a confirmation opened over a form closes on its own. |

**Why:** Delete card opens a confirmation over the card modal. Both modals listened for Escape, so one press closed both, and the card modal's focus trap pulled Tab out of the confirmation. The test for this now presses Escape in the confirmation and checks that the card modal stays open.

---

## Round 17: Board header (2026-11-30)

**Trigger:** I built Members, Analytics, and board settings (tasks 23.4, 23.6, 23.7) and checked them in Edge as an Admin and as a User. These were read-only checks: no live members were added or removed.

### C-44: One Members panel, and the key can be changed with the name (`specs/design.md` 2, 6.1, 6.6; `specs/tasks.md` 23)

**Before**
> | `/boards/[id]` | `app/boards/[id]/page.tsx` | **Server** | `GET /api/boards/<id>` | `KanbanBoard` (client), `SearchInput`, `AddColumnForm`, `AnalyticsPanel` (admin only), `MembersPanel` |

**After**
> | `/boards/[id]` | `app/(app)/boards/[id]/page.tsx` | **Server** | `GET /api/boards/<id>`, `GET /api/boards/<id>/members`, `GET /api/users/me/stats` (in parallel) | `BoardHeader` (client: `MembersPanel`, `AnalyticsPanel` and `BoardSettingsForm` for Admins), `StatCards`, `KanbanBoard` (client) |

**Why:** The first design split membership into `MembersPanel` and a separate `AddMemberForm` modal. Adding someone is something you do while looking at the list, so the form is now at the bottom of the panel, and one modal does the whole job. R20.1 lets an Admin change the board's card key, but no screen offered it; it sits next to the name in board settings, with a note that existing card codes change too. The panel also lets an Admin leave a board (the API keeps at least one Admin, R12.6, and the message shows in the panel).

---

## Round 18: My Tasks, Profile, Settings, and Help (2026-11-30)

**Trigger:** I built four pages (tasks 26, 27, 58, 59) and checked them in Edge against the live API. The check found a seed-data problem, not a code problem: two cards sat in a Completed column without being marked complete, so My Tasks showed them as overdue. I marked them complete on the live API.

### C-45: Page rows follow the route group and keep forms on the client (`specs/design.md` 2, 6.1)

**Before**
> | `/profile` | `app/profile/page.tsx` | Client | `PATCH /api/users/me` | `ProfileForm` pre-filled from `AuthContext`, `BaseButton` |
> | `/settings` | `app/settings/page.tsx` | Client | `PATCH /api/users/me/password` | `PasswordForm`, `BaseButton` |

**After**
> | `/profile` | `app/(app)/profile/page.tsx` | Server shell, Client form | `PATCH /api/users/me` | `PagePanel`, `ProfileForm` (client) pre-filled from `AuthContext`, `BaseButton` |
> | `/settings` | `app/(app)/settings/page.tsx` | Server shell, Client form | `PATCH /api/users/me/password` | `PagePanel`, `PasswordForm` (client), `BaseButton` |

**Why:** Since round 13 the signed-in pages live in `app/(app)/`, but the page table still pointed at the old paths. Profile and Settings were listed as Client pages; as with login (C-32), only the form needs the browser, so each page is a Server Component around a client form (FE-02). All four pages share `PagePanel`, so their titles and padding match the Dashboard without copying classes. My Tasks lists open cards first and the soonest due first, so the list answers "what should I do next" (R13.3).

---

## Round 19: Activity, Calendar, Timeline, Notes, Companies, and search (2026-11-30)

**Trigger:** I built the last six screens (tasks 52–57, 60) and checked them in Edge against the live API, including the phone width for each page.

### C-46: The last page rows, as built (`specs/design.md` 2, 6.1, 6.11)

**Before**
> | `/companies` | `app/companies/page.tsx` | Client | `GET`/`POST /api/companies`, `PATCH`/`DELETE /api/companies/<id>` | `CompanyList`, `CompanyForm` in `BaseModal` |

**After**
> | `/companies` | `app/(app)/companies/page.tsx` | Server shell (`GET /api/companies`, `GET /api/boards`), Client view | `POST /api/companies`, `PATCH`/`DELETE /api/companies/<id>`, `PATCH /api/boards/<id>` `{ company_id }` | `PagePanel`, `CompaniesView` (company tiles, Link a board), name form in `BaseModal` |

**Why:** The same correction as C-45 for the remaining pages: paths in `app/(app)/`, and a server shell that fetches what the page needs first, so the first paint isn't a spinner. Companies also gained a "Link a board" menu. R27.4 lets an Admin attach a board to a company, but no screen offered it, and without it the page would only ever list companies with no boards. The menu only offers boards you're an Admin of, matching the API rule.

### C-47: Board tabs survive a reload, and calendar days are composite controls (`specs/design.md` 6.11)

**Before**
> - **Tabs:** Kanban, Timeline, and Calendar (`BoardViewTabs`), with the choice kept in the URL as `?view=`.

**After**
> ... kept in the URL as `?view=`, so a reload or a shared link opens the same tab. ... a calendar day is a button that holds the date, up to two chips, and "+N more" ... written in place in `MonthCalendar.tsx`.

**Why:** The design said the tab is in the URL but not what that buys, so I wrote it down: the browser check reloads on the Calendar tab and expects to stay there. A calendar day is one of the places FE-05's "no raw buttons" can't apply, like the sidebar's toggles in V-06: it's a grid cell with its own layout, not an action. I wrote the exception into the design so it's a decision on record, not a silent one. The note tiles, which first reused `BaseButton` with conflicting classes, got a shared `TileButton` instead.
---
## Round 20: End-to-end tests on the live app (2026-12-01)
**Trigger:** I ran the Playwright suite against `https://revotask-ihsan.vercel.app`. The first run gave 15 passed, 6 failed, 9 skipped, and most failures were on the iPhone 13 (WebKit) project.
### C-48: Specs wait for hydration, and the phone check measures the page (`specs/design.md` 7)
**Before**
> - Mobile project (iPhone 13 viewport): the board page scrolls horizontally, and the header has no overflow.
**After**
> - Mobile project (iPhone 13 viewport): the board page scrolls horizontally, and the page itself has no overflow (`document.documentElement.scrollWidth - innerWidth <= 0`).
> **Hydration.** Every spec that types into a server-rendered form first calls `waitForHydration()` ...
**Why:** Two things the first run showed. First, "the header has no overflow" was too narrow: the real fault was the whole page being 645 px wider than a 390 px screen, caused by absolutely positioned `sr-only` counts escaping the board strip (violation report V-08), and a header check would have passed. Measuring the document is the check that matches R5.3. Second, three of the failures were WebKit filling in the login form before React had hydrated it, so the fields looked filled but the state was empty and the form answered "Enter your email." I rejected a fixed delay because I don't allow `waitForTimeout` (FE-14), so the helper waits until React has attached to the form. The desktop failure was a locator matching two `role="alert"` elements (the form message and Next's route announcer), so the spec now looks inside the form.
