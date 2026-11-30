# RevoTask: Implementation Tasks

Each task names the files it creates, the acceptance criteria it satisfies (from `requirements.md`), the design section it follows (from `design.md`), and the guidelines that apply. A task is done only when its tests pass and its code has been reviewed against the listed guidelines. Any violation found in review is logged in `docs/violation-report.md` before it is fixed.

Order of work: backend foundation → each blueprint with its tests → first deploy → frontend foundation → pages → E2E → final deploy → documentation. I deploy the API early (task 11) so CORS, environment, and PostgreSQL SSL problems show up before the frontend depends on them.

Round 8 (2026-11-13) added Phase B2 (tasks 38–47, built right after Phase B) and Phase D2 (tasks 48–61, built together with Phases C and D).

Legend: `[ ]` not started, `[x]` done.

---

## Phase A: Backend foundation

- [x] **1. Flask project skeleton**
  - Files: `backend/app/__init__.py` (`create_app`), `backend/app/extensions.py`, `backend/config.py`, `backend/requirements.txt`, `backend/.env.example`, `backend/Procfile`
  - Register all blueprints under `/api`. Configure CORS from `CORS_ORIGINS`. Set JWT expiry to 24 h. Rewrite `postgres://` to `postgresql://`.
  - Design: 2, 6.7, 8 · Guidelines: BE-12, BE-13, BE-14, DB-13

- [x] **2. Response envelope and error handling**
  - Files: `backend/app/utils/responses.py`, `backend/app/errors.py`
  - `success()`, `error()`, typed exceptions, handlers for 400 (Marshmallow), 401 (JWT loaders), 403, 404, 405, 409, 500.
  - ACs: R3.4, R17.1 · Design: 5.1 · Guidelines: BE-03, BE-04, BE-05

- [x] **3. Models and initial migration**
  - Files: `backend/app/models/base.py`, `user.py`, `board.py` (`Board`, `BoardMember`), `column.py` (`BoardColumn`), `card.py`, `comment.py`, `notification.py`, `backend/migrations/`
  - Card: UUID `id`, `created_at`, `updated_at`, `deleted_at`, `order = db.Column(db.Float, nullable=False)`. Run `flask db migrate -m "create initial schema"`, read the file, then `flask db upgrade`.
  - ACs: R5.1, R8.1 · Design: 3 · Guidelines: DB-01, DB-02, DB-03, DB-07, DB-08, DB-09, DB-10

- [x] **4. Permission helpers and ordering helpers**
  - Files: `backend/app/utils/permissions.py` (`require_member`, `require_admin`), `backend/app/utils/ordering.py` (`next_order`, `needs_rebalance`, `rebalance`)
  - ACs: R4.5, R4.6, R6.1, R7.1, R8.7 · Design: 4, 5.11 · Guidelines: BE-09, DB-03, DB-04, DB-05

- [x] **5. Test harness**
  - Files: `backend/tests/conftest.py` (app on SQLite in-memory, `client`, `user`, `auth_headers`, `other_user_headers`, `board`, `column`, `card`, `comment` fixtures)
  - Guidelines: BE-15, DB-13

## Phase B: Backend blueprints (each with its pytest file)

- [x] **6. Health and Auth blueprint** (`app/health.py`, `app/blueprints/auth/`)
  - [x] 6.1 `GET /api/health`, returns 200 `{ status: "ok" }` with no token · ACs: R16.1 · Design: 5.2
  - [x] 6.2 `POST /api/auth/register`: `RegisterSchema`, hash the password, 201 / 400 / 409 · ACs: R1.1, R1.2, R1.3 · Design: 5.3 · Guidelines: BE-06, BE-07, BE-10, DB-09
  - [x] 6.3 `POST /api/auth/login`: `LoginSchema`, 200 `{ token, expires_in, user }` / 401 with one shared message · ACs: R2.1, R2.2 · Design: 5.3 · Guidelines: BE-08, BE-10
  - [x] 6.4 `backend/tests/test_auth.py`, `test_health.py`: success, duplicate email, missing fields, wrong password, unknown email (same message), no password in any response, 401 on a protected route without a token (R3.4)

- [x] **7. Users blueprint** (`app/blueprints/users/`)
  - [x] 7.1 `GET /api/users/me`: `UserSchema`, no password field · ACs: R15.1 · Design: 5.10 · Guidelines: BE-07
  - [x] 7.2 `PATCH /api/users/me`: `UserUpdateSchema` with `unknown = RAISE`, 409 on a taken email · ACs: R15.2, R15.3, R15.4 · Design: 5.10 · Guidelines: BE-06, BE-10
  - [x] 7.3 `backend/tests/test_users.py`: 200, `password` key returns 400, unknown key returns 400, taken email returns 409, 401 without token

- [x] **8. Boards blueprint, including members** (`app/blueprints/boards/`)
  - [x] 8.1 `POST /api/boards`: create the board and add the creator as admin · ACs: R4.1 · Design: 5.4
  - [x] 8.2 `GET /api/boards`: only the user's active boards, with `my_role` and `member_count` · ACs: R4.2 · Design: 5.4
  - [x] 8.3 `GET /api/boards/<id>`: nested columns and cards, sorted, 3 queries · ACs: R4.6, R5.1, R8.6 · Design: 5.4 · Guidelines: DB-05, DB-12
  - [x] 8.4 `PATCH /api/boards/<id>`: admin only · ACs: R4.3, R4.5 · Design: 5.4 · Guidelines: BE-09
  - [x] 8.5 `DELETE /api/boards/<id>`: admin only, soft-delete cascade · ACs: R4.4, R4.5 · Design: 5.4 · Guidelines: DB-06
  - [x] 8.6 `GET /api/boards/<id>/members` · ACs: R12.1 · Design: 5.4
  - [x] 8.7 `POST /api/boards/<id>/members`: admin only, 404 / 409, restore a soft-deleted membership, `board_member_added` notification · ACs: R12.2, R12.3, R12.7, R10.1 · Design: 5.4, 3.4 · Guidelines: BE-11
  - [x] 8.8 `PATCH /api/boards/<id>/members/<user_id>`: change role, last-admin guard · ACs: R12.4, R12.6, R12.7 · Design: 5.4
  - [x] 8.9 `DELETE /api/boards/<id>/members/<user_id>`: remove, last-admin guard · ACs: R12.5, R12.6, R12.7 · Design: 5.4
  - [x] 8.10 `backend/tests/test_boards.py`, `test_members.py`: each route's success path, 403 for a non-member and for a non-admin, 404 for a deleted board, deleted columns and cards hidden from `GET /api/boards/<id>`, query-count assertion for NFR-2

- [x] **9. Columns blueprint** (`app/blueprints/columns/`)
  - [x] 9.1 `POST /api/boards/<id>/columns`: append with `next_order` (1024 for the first column) · ACs: R6.1 · Design: 5.5, 4
  - [x] 9.2 `PATCH /api/columns/<id>` · ACs: R6.2 · Design: 5.5
  - [x] 9.3 `DELETE /api/columns/<id>`: soft-delete cascade to cards · ACs: R6.3 · Design: 5.5 · Guidelines: DB-06
  - [x] 9.4 `PATCH /api/boards/<id>/columns/reorder`: `ColumnReorderSchema`, every id must be on this board · ACs: R6.4, R6.5 · Design: 5.5, 4 · Guidelines: BE-06, DB-03
  - [x] 9.5 `backend/tests/test_columns.py`: first order is 1024 and the next is 2048, rename, delete hides cards, reorder succeeds, reorder with a foreign column returns 400, order ≤ 0 returns 400, 403 for a non-member

- [x] **10. Cards blueprint** (`app/blueprints/cards/`)
  - [x] 10.1 `GET /api/cards?assignee=me`: join through columns and boards to memberships, include board and column names · ACs: R13.1, R13.2 · Design: 5.6 · Guidelines: DB-05, DB-11
  - [x] 10.2 `POST /api/columns/<id>/cards`: `CardCreateSchema`, assignee must be a member, `card_assigned` notification · ACs: R7.1, R7.4, R10.1 · Design: 5.6 · Guidelines: BE-06, BE-11
  - [x] 10.3 `PATCH /api/cards/<id>`: `CardUpdateSchema`, `is_completed` sets or clears `completed_at`, notify a new assignee · ACs: R7.2, R7.3, R7.4, R10.1 · Design: 5.6
  - [x] 10.4 `DELETE /api/cards/<id>`: soft delete · ACs: R7.5 · Design: 5.6
  - [x] 10.5 `PATCH /api/cards/<id>/position`: `CardPositionSchema` (UUID `column_id`, `order` > 0), same-board check, rebalance, `{ card, rebalanced }` · ACs: R8.1, R8.2, R8.3, R8.7 · Design: 5.6, 4 · Guidelines: BE-06, DB-03, DB-04
  - [x] 10.6 `backend/tests/test_cards.py`: create at 1024, assignee not a member returns 400, complete and uncomplete, move succeeds, non-UUID `column_id` returns 400, order 0 and −1 return 400, other board returns 400, rebalance triggers when the gap is below 1e-6, my-tasks list, `assignee=bob` returns 400

- [x] **11. First API deploy (early smoke test)**: *postponed on 2026-11-13, done on 2026-11-28 after Phase B2. Live at https://revotask-e268.onrender.com.*
  - Render web service (root `backend`) with a Supabase PostgreSQL database, instead of Railway (CHANGELOG C-23). Set the environment variables from `backend/.env.example`. Start command: `flask db upgrade && gunicorn "app:create_app()" --bind 0.0.0.0:$PORT --workers 2`.
  - Check `GET /api/health`, `POST /api/auth/register`, and `POST /api/auth/login` on the public URL with Postman. Note any CORS, SSL, or env issues in `docs/deployment-notes.md`.
  - ACs: R16.1, R1.1, R2.1 · Design: 8

- [x] **12. Comments blueprint** (`app/blueprints/comments/`)
  - [x] 12.1 `GET /api/cards/<id>/comments`: oldest first, with author · ACs: R9.4 · Design: 5.7
  - [x] 12.2 `POST /api/cards/<id>/comments`: `CommentCreateSchema` (trimmed, 1–2000 chars), `card_commented` notification · ACs: R9.1, R9.2, R9.3, R10.1 · Design: 5.7 · Guidelines: BE-06, BE-11
  - [x] 12.3 `PATCH /api/comments/<id>`: owner only · ACs: R9.5, R9.7 · Design: 5.7 · Guidelines: BE-09
  - [x] 12.4 `DELETE /api/comments/<id>`: owner only, soft delete · ACs: R9.6, R9.7 · Design: 5.7
  - [x] 12.5 `backend/tests/test_comments.py`: **201** success, **400** missing content, **400** blank content, **401** no token, **403** non-author edit, **403** non-author delete, 403 non-member list, 404 deleted card, notification created for the card owner but not the author

- [x] **13. Notifications blueprint** (`app/blueprints/notifications/`)
  - [x] 13.1 `GET /api/notifications`: `NotificationQuerySchema` (`page` ≥ 1, `per_page` 1–100), newest first, `unread_count` across all pages · ACs: R10.2, R10.3 · Design: 5.8 · Guidelines: BE-11, DB-07
  - [x] 13.2 `PATCH /api/notifications/<id>/read`: owner only · ACs: R10.4 · Design: 5.8
  - [x] 13.3 `backend/tests/test_notifications.py`: pagination, defaults, `per_page=101` returns 400, `page=0` returns 400, `unread_count` counts beyond page 1, mark-read, 403 for another user

- [x] **14. Analytics blueprint** (`app/blueprints/analytics/`)
  - [x] 14.1 `GET /api/boards/<id>/analytics`: admin only. `cards_per_column` (outer join), `completed_this_week`, `member_activity`, all computed with joins and `group_by` in `service.py` · ACs: R11.1, R11.2, R11.3, R11.4, R11.5 · Design: 5.9 · Guidelines: DB-11, BE-09
  - [x] 14.2 `backend/tests/test_analytics.py`: an empty column counts 0, a deleted card is excluded, a card completed last week is excluded, member counts are correct, 403 for a non-admin

## Phase B2: Backend additions (round 8)

- [x] **38. Board roles: Admin and User**
  - `PATCH /api/cards/<id>`, `DELETE /api/cards/<id>`, and all four column routes require `admin`. Creating and moving cards, comments, and time entries stay open to every member.
  - Update `test_cards.py` and `test_columns.py`: a User gets 403 on card edit, card delete, and every column route, and can still create and move cards.
  - ACs: R19.1, R19.2, R19.3, R19.4, R19.5, R19.6, R6.1, R6.2, R6.3, R6.4, R7.2, R7.5 · Design: 5.11 · Guidelines: BE-09, BE-15

- [x] **39. Card numbers, due dates, Urgent, column colours, comment count**
  - Migration "add card details": `boards.key`, `boards.card_seq`, `columns.color`, `cards.number`, `cards.due_date`, and the priority check with `urgent`. Existing rows are backfilled in the migration.
  - Card numbers follow DB-14. `comment_count` in `GET /api/boards/<id>` comes from one grouped query.
  - Tests: key from name, numbers 1, 2, 3 and not reused after a delete, `urgent` accepted, bad `due_date` gives 400, colours in order, comment count, board view still a fixed query count.
  - ACs: R20.1, R20.2, R20.3, R20.4, R20.5, R20.7 · Design: 3.3, 3.4, 5.12 · Guidelines: DB-08, DB-10, DB-12, DB-14

- [x] **40. Time tracking** (cards blueprint)
  - [x] 40.1 `POST /api/cards/<id>/time`, with a migration for `time_entries` · ACs: R21.1, R21.2
  - [x] 40.2 `GET /api/cards/<id>/time` · ACs: R21.3
  - [x] 40.3 `backend/tests/test_time.py`
  - Design: 3.4, 5.12 · Guidelines: BE-06, DB-08

- [x] **41. Dashboard statistics** (users blueprint)
  - [x] 41.1 `GET /api/users/me/stats` · ACs: R22.1, R22.2 · Guidelines: DB-11
  - [x] 41.2 `backend/tests/test_stats.py`, including a fixed query count

- [x] **42. Activity blueprint** (`app/blueprints/activity/`)
  - [x] 42.1 `activities` table and `record_activity()`, called from the card, comment, and member services · ACs: R23.1
  - [x] 42.2 `GET /api/activity` · ACs: R23.2
  - [x] 42.3 `backend/tests/test_activity.py`
  - Design: 5.14 · Guidelines: BE-01, BE-11

- [x] **43. Calendar query** (cards blueprint)
  - [x] 43.1 `GET /api/calendar` · ACs: R24.1, R24.2
  - [x] 43.2 `backend/tests/test_calendar.py`
  - Design: 5.12

- [x] **44. Notes blueprint** (`app/blueprints/notes/`)
  - [x] 44.1 `GET /api/boards/<id>/notes` · ACs: R26.1
  - [x] 44.2 `POST /api/boards/<id>/notes` · ACs: R26.2
  - [x] 44.3 `PATCH /api/notes/<id>` · ACs: R26.3
  - [x] 44.4 `DELETE /api/notes/<id>` · ACs: R26.3
  - [x] 44.5 `backend/tests/test_notes.py`
  - Design: 5.15 · Guidelines: BE-01, BE-09

- [x] **45. Companies blueprint** (`app/blueprints/companies/`)
  - [x] 45.1 `GET /api/companies` · ACs: R27.2
  - [x] 45.2 `POST /api/companies` · ACs: R27.1
  - [x] 45.3 `PATCH /api/companies/<id>` · ACs: R27.3
  - [x] 45.4 `DELETE /api/companies/<id>` · ACs: R27.3
  - [x] 45.5 `company_id` on `PATCH /api/boards/<id>` · ACs: R27.4
  - [x] 45.6 `backend/tests/test_companies.py`
  - Design: 5.16 · Guidelines: BE-01, DB-06

- [x] **46. Password change** (users blueprint)
  - [x] 46.1 `PATCH /api/users/me/password` · ACs: R29.1, R29.2
  - [x] 46.2 tests in `backend/tests/test_users.py`
  - Design: 5.13 · Guidelines: BE-10, DB-09

- [x] **47. Search blueprint** (`app/blueprints/search/`)
  - [x] 47.1 `GET /api/search` · ACs: R30.1, R30.2
  - [x] 47.2 `backend/tests/test_search.py`
  - Design: 5.17 · Guidelines: BE-01, DB-05

## Phase C: Frontend foundation

- [x] **15. Next.js project skeleton**
  - Files: `frontend/` (App Router, TypeScript strict, Tailwind), `frontend/.env.example`, `frontend/types/index.ts`, `app/layout.tsx` with `<Toaster />`
  - Design: 2, 6.7 · Guidelines: FE-01, FE-15

- [x] **16. API client, errors, toast**
  - Files: `lib/apiClient.ts`, `lib/errors.ts` (`ApiError` with `statusCode` and `message`), `lib/toast.ts` (`showSuccess`, `showError`, `showLoading`)
  - ACs: R17.2, R17.4 · Design: 6.3 · Guidelines: FE-03, FE-04

- [x] **17. Auth context and route protection**
  - Files: `context/AuthContext.tsx`, `lib/auth.ts` (cookie helpers, safe in Client Components), `lib/serverAuth.ts` (`getServerSession`, `getServerToken`, `serverApi`), `app/logout/route.ts`, `proxy.ts`, `components/layout/Header.tsx` (Logout)
  - ACs: R2.3, R3.1, R3.2, R3.5 · Design: 6.2 · Guidelines: FE-08

- [x] **18. Shared components** (`components/shared/`)
  - [x] 18.1 `BaseButton.tsx`: `primary`, `secondary`, and `destructive` variants, plus `loading` · ACs: R18.1 · Design: 6.5 · Guidelines: FE-05
  - [x] 18.2 `BaseBadge.tsx`: color variants, always with text · ACs: R18.2, R7.6 · Design: 6.5 · Guidelines: FE-05, FE-13
  - [x] 18.3 `BaseModal.tsx`: focus trap, Escape, `role="dialog"`, labelled title · ACs: R18.3, R18.4 · Design: 6.5 · Guidelines: FE-06, FE-13
  - [x] 18.4 `__tests__/components/*.test.tsx`: each variant found by role and name, disabled and `aria-busy` while loading, modal closes on Escape, backdrop, and Close, focus moves into the modal, Tab stays inside, focus returns to the trigger · Guidelines: FE-16

- [x] **19. Hooks**
  - [x] 19.1 `hooks/useErrorHandler.ts`: status → toast map, logout on 401 · ACs: R3.3, R17.3 · Design: 6.4 · Guidelines: FE-04
  - [x] 19.2 `hooks/useDebounce.ts`: 300 ms · ACs: R14.1 · Design: 6.4 · Guidelines: FE-11
  - [x] 19.3 `lib/ordering.ts`: midpoint, top, bottom, and append orders · ACs: R8.4 · Design: 4 · Guidelines: DB-03
  - [x] 19.4 `hooks/useDragAndDrop.ts`: native HTML5 drag-and-drop, snapshot, optimistic move, `PATCH /api/cards/<id>/position`, apply `rebalanced`, revert on error · ACs: R8.4, R8.5, R8.7 · Design: 6.4 · Guidelines: FE-09
  - [x] 19.5 `hooks/useNotifications.ts`: fetch on mount, then every 30 s, clean up the interval, `markRead` · ACs: R10.5, R10.7 · Design: 6.4 · Guidelines: FE-10
  - [x] 19.6 `__tests__/hooks/useDragAndDrop.test.tsx`: reverts when `apiClient` rejects. (`useErrorHandler` and `lib/ordering` tests already live in `__tests__/hooks/` and `__tests__/lib/`.)

## Phase D: Frontend pages

- [x] **20. `/register` page** (`app/register/page.tsx`, `components/auth/RegisterForm.tsx`)
  - Controlled inputs, client validation (name required, email format, password ≥ 8), `POST /api/auth/register`, toast, redirect to `/login`.
  - ACs: R1.4, R1.5 · Design: 6.1 · Guidelines: FE-05, FE-07
  - Test: `__tests__/auth/RegisterForm.test.tsx` shows field errors without calling the API

- [x] **21. `/login` page** (`app/login/page.tsx`, `components/auth/LoginForm.tsx`)
  - `POST /api/auth/login`, store the token in `AuthContext`, redirect to `/`, show the error on the page on failure.
  - ACs: R2.3, R2.4 · Design: 6.1, 6.2 · Guidelines: FE-07, FE-08
  - Test: `__tests__/auth/LoginForm.test.tsx`; route protection in `__tests__/auth/proxy.test.ts`; Logout in `__tests__/layout/Sidebar.test.tsx` (it moved to the sidebar's account menu in task 49)

- [x] **22. `/` Dashboard page** (`app/(app)/page.tsx`, Server Component)
  - Also wires the sidebar's New board button in Group Collections to `CreateBoardForm` (R32.1).
  - Files: `components/boards/BoardGrid.tsx`, `components/boards/CreateBoardForm.tsx` (inside `BaseModal`)
  - `GET /api/boards` on the server, then `POST /api/boards` and `router.refresh()`.
  - ACs: R4.1, R4.2, R4.7 · Design: 6.1 · Guidelines: FE-02, FE-06

- [x] **23. `/boards/[id]` Board Detail page** (`app/(app)/boards/[id]/page.tsx`, Server Component)
  - Also adds the top bar's member avatars and Create Task button, which opens `AddCardForm` (R32.3), and calls `rememberBoard()` so the sidebar's Task link opens this board next time, and renders `StatCards` under the board title (task 50, R22.3).
  - [x] 23.1 Server fetch of `GET /api/boards/<id>`, and `notFound()` on 404, and `serverApi()` sends a 401 to `/logout` (6.2) · ACs: R5.2, R8.6 · Guidelines: FE-02
  - [x] 23.2 `KanbanBoard.tsx`, `KanbanColumn.tsx`, `CardItem.tsx`: horizontal scroll layout, drag handlers from `useDragAndDrop`, `data-testid` hooks · ACs: R5.3, R7.6, R8.4, R8.5 · Guidelines: FE-09, FE-12, FE-14
  - [x] 23.3 `ColumnNameForm.tsx` (add and rename), `AddCardForm.tsx` inside `BaseModal`; column rename, delete, and Move left/right (`PATCH /api/boards/<id>/columns/reorder`) · ACs: R6.1, R6.2, R6.3, R6.4, R6.6, R7.1 · Guidelines: FE-06
  - [x] 23.4 Board rename (and card key, R20.1) and delete for admins, in `BoardSettingsForm.tsx` and `BoardHeader.tsx` · ACs: R4.3, R4.4
  - [x] 23.5 Search in `BoardToolbar.tsx` + `useDebounce` filter + "No cards match" · ACs: R14.1, R14.2, R14.3 · Guidelines: FE-11
  - [x] 23.6 `MembersPanel.tsx` with the add-member form inside it (`BaseModal`) · ACs: R12.1, R12.2, R12.4, R12.5 · Guidelines: FE-06
  - [x] 23.7 `AnalyticsPanel.tsx`: admin only, `GET /api/boards/<id>/analytics` · ACs: R11.6

- [x] **24. `CardDetailModal.tsx`** (`components/cards/`, Client Component)
  - [x] 24.1 `BaseModal` shell with card fields (title, description, priority, assignee, complete toggle, delete) and a "Move to column" select · ACs: R7.2, R7.3, R7.5, R9.8 · Guidelines: FE-06, FE-13
  - [x] 24.2 `components/comments/CommentList.tsx`, `CommentItem.tsx` (edit in place, owner-only controls), `CommentForm.tsx` (`POST /api/cards/<id>/comments`) · ACs: R9.1, R9.4, R9.5, R9.6, R9.8, R9.9 · Guidelines: FE-07

- [x] **25. `NotificationBell.tsx`** (`components/layout/`)
  - Unread badge (hidden at 0), dropdown list, click marks a notification as read. `aria-label` includes the count.
  - ACs: R10.6, R10.7 · Design: 6.1 · Guidelines: FE-10, FE-13
  - Test: `__tests__/NotificationBell.test.tsx` shows the count and hides it at 0

- [x] **26. `/my-tasks` page** (`app/(app)/my-tasks/page.tsx`, Server Component)
  - `GET /api/cards?assignee=me`, grouped by board name, links to boards, empty state, buttons via `BaseButton`.
  - ACs: R13.3, R13.4, R18.1 · Design: 6.1 · Guidelines: FE-02, FE-05

- [x] **27. `/profile` page** (`app/(app)/profile/page.tsx`, `components/profile/ProfileForm.tsx`)
  - Controlled inputs pre-filled from `AuthContext`, `PATCH /api/users/me`, update context, toast, buttons via `BaseButton`.
  - ACs: R15.2, R15.5, R18.1 · Design: 6.1 · Guidelines: FE-05, FE-07

## Phase D2: Frontend additions (round 8)

- [x] **48. Iris theme and icons**
  - Files: `app/globals.css` (`@theme` with the `brand` scale, `@utility bg-brand-gradient`), `lib/theme.ts` (`columnTone`, `priorityTone`), `components/shared/IconTile.tsx`, the `lucide-react` package.
  - ACs: R33.1 · Design: 6.9 · Guidelines: FE-17, FE-19

- [x] **49. App shell**
  - Done: sidebar, drawer, top bar with breadcrumbs, bell, and Help, `app/(app)/layout.tsx`. Four controls need forms that don't exist yet and are wired where those forms are built: Search (task 60), New board (task 22), Create Task and member avatars (task 23).
  - Files: `components/layout/Sidebar.tsx` (with the drawer below 860 px), `components/layout/Header.tsx`, `app/layout.tsx` (full-viewport layout).
  - ACs: R32.1, R32.2, R32.3, R32.4 · Design: 6.8 · Guidelines: FE-12, FE-13

- [x] **50. Stat cards** (`components/dashboard/StatCards.tsx` on `/` and `/boards/[id]`)
  - Done on `/`. The board page renders the same component in task 23.
  - ACs: R22.3 · Design: 6.8 · Guidelines: FE-02, FE-19

- [x] **51. Kanban visuals, motion, and role-aware controls**
  - Files: `CardItem.tsx`, `KanbanColumn.tsx`, `hooks/useDragAndDrop.ts` (FLIP and ghost), `hooks/usePrefersReducedMotion.ts`, `lib/permissions.ts`.
  - ACs: R19.7, R20.6, R20.7, R33.2, R33.3, R33.4, R33.5, R33.6 · Design: 6.10, 6.11 · Guidelines: FE-09, FE-18, FE-20
  - R33.3 (a status change in `CardDetailModal` flies the card to its new column) was finished with task 24.

- [x] **52. Board toolbar: view tabs and Filter** (`BoardViewTabs.tsx`, `PriorityFilter.tsx`)
  - Filter is done (in `BoardToolbar.tsx`). The Kanban / Timeline / Calendar tabs come with tasks 53 and 54, so no tab leads to an empty view.
  - ACs: R31.1, R31.2 · Design: 6.11 · Guidelines: FE-11

- [x] **53. Timeline tab** (`components/boards/TimelineView.tsx`)
  - ACs: R25.1, R25.2 · Design: 6.11

- [x] **54. Calendar page and tab** (`app/(app)/calendar/page.tsx`, `components/calendar/MonthCalendar.tsx`)
  - ACs: R24.3 · Design: 6.1, 6.11

- [x] **55. Activity page and Recent Activities** (`app/(app)/activity/page.tsx`, `components/activity/ActivityList.tsx`)
  - ACs: R23.3 · Design: 6.1, 6.8 · Guidelines: FE-02

- [x] **56. Notes page** (`app/(app)/notes/page.tsx`, `NoteList.tsx`, `NoteForm.tsx`)
  - ACs: R26.4 · Design: 6.1 · Guidelines: FE-06, FE-07

- [x] **57. Companies page** (`app/(app)/companies/page.tsx`, `CompanyList.tsx`, `CompanyForm.tsx`)
  - ACs: R27.5 · Design: 6.1 · Guidelines: FE-06, FE-07

- [x] **58. Help page** (`app/(app)/help/page.tsx`)
  - ACs: R28.1 · Design: 6.1

- [x] **59. Settings page** (`app/(app)/settings/page.tsx`, `PasswordForm.tsx`)
  - ACs: R29.3 · Design: 6.1 · Guidelines: FE-05, FE-07

- [x] **60. Search palette** (`components/layout/SearchPalette.tsx`, Ctrl+K)
  - Also adds the Search button to the top of the sidebar (R32.1).
  - ACs: R30.3 · Design: 6.8 · Guidelines: FE-06, FE-11

- [x] **61. CardDetailModal additions**: due date, Log time, and read-only fields for Users
  - ACs: R21.4, R19.7 · Design: 6.11 · Guidelines: FE-06, FE-20

## Phase E: End-to-end tests and deployment

- [x] **28. Deploy the frontend to Vercel**
  - Root `frontend/`. Set `NEXT_PUBLIC_API_BASE_URL` and `API_BASE_URL` to the Render URL. Add the Vercel URL to `CORS_ORIGINS` on Render and redeploy the API.
  - Design: 8

- [x] **29. Playwright setup** (`frontend/playwright.config.ts`)
  - `baseURL` from `E2E_BASE_URL`, desktop Chromium and mobile (iPhone 13) projects, HTML reporter, `retries: 1` on CI only.
  - Guidelines: FE-14

- [x] **30. `e2e/auth.spec.ts`:** the 4 auth scenarios
  - Valid login redirects to `/`. Invalid credentials show an error. An unauthenticated visit redirects to `/login`. After logout, `/` redirects to `/login`.
  - ACs: R2.3, R2.4, R3.1, R3.2 · Design: 7

- [x] **31. `e2e/kanban.spec.ts`:** the 8-step Kanban journey
  - Log in, create a board, add 2 columns, create a card, drag it to the second column, reload and check it's still there, add a comment, edit the comment.
  - ACs: R4.1, R6.1, R7.1, R8.4, R8.6, R9.1, R9.5, R9.9 · Design: 7

- [x] **32. `e2e/features.spec.ts`:** search, notification bell, mobile layout
  - ACs: R14.1, R14.3, R10.6, R5.3 · Design: 7

- [x] **33. Run the full suite against the live Vercel URL**
  - `E2E_BASE_URL=<vercel url> npx playwright test`. All tests pass. Commit `frontend/playwright-report/`. Check with `grep -r waitForTimeout frontend/e2e` that there are 0 matches.
  - Guidelines: FE-14

## Phase F: Evidence and documentation

- [ ] **34. Guideline before/after comparison** (`docs/guideline-comparison.md`)
  - Generate the comments blueprint twice: once with steering turned off and once with it on. Score both against the same checklist (envelope, status codes, schema validation, thin routes, owner check, soft-delete filter), and record both scores and the diffs.
  - Guidelines: all BE and DB rules

- [ ] **35. Violation report** (`docs/violation-report.md`)
  - At least 3 violations found in AI-generated code. Each lists the file, the code before, the guideline ID it breaks, the fix, and the commit.

- [ ] **36. `README.md`**
  - Overview, AI workflow summary, features, technologies, local setup (backend and frontend), how to run tests (pytest, `npm test`, Playwright including `npx playwright install` and `npx playwright show-report`), live URLs, and screenshots in `docs/screenshots/`.

- [ ] **37. Screenshots** (`docs/screenshots/`)
  - Postman hitting all 8 blueprints on the public URL. Dashboard, Board Detail, Card Detail Modal with comments, My Tasks, Profile, Register, and Login. A card mid-drag. The notification bell with a count. The Playwright report. Mobile device mode.

---

## Coverage check

### Every route has a task

| Route | Task |
|---|---|
| `GET /api/health` | 6.1 |
| `POST /api/auth/register` | 6.2 |
| `POST /api/auth/login` | 6.3 |
| `GET /api/users/me` | 7.1 |
| `PATCH /api/users/me` | 7.2 |
| `POST /api/boards` | 8.1 |
| `GET /api/boards` | 8.2 |
| `GET /api/boards/<id>` | 8.3 |
| `PATCH /api/boards/<id>` | 8.4 |
| `DELETE /api/boards/<id>` | 8.5 |
| `GET /api/boards/<id>/members` | 8.6 |
| `POST /api/boards/<id>/members` | 8.7 |
| `PATCH /api/boards/<id>/members/<user_id>` | 8.8 |
| `DELETE /api/boards/<id>/members/<user_id>` | 8.9 |
| `POST /api/boards/<id>/columns` | 9.1 |
| `PATCH /api/columns/<id>` | 9.2 |
| `DELETE /api/columns/<id>` | 9.3 |
| `PATCH /api/boards/<id>/columns/reorder` | 9.4 |
| `GET /api/cards?assignee=me` | 10.1 |
| `POST /api/columns/<id>/cards` | 10.2 |
| `PATCH /api/cards/<id>` | 10.3 |
| `DELETE /api/cards/<id>` | 10.4 |
| `PATCH /api/cards/<id>/position` | 10.5 |
| `GET /api/cards/<id>/comments` | 12.1 |
| `POST /api/cards/<id>/comments` | 12.2 |
| `PATCH /api/comments/<id>` | 12.3 |
| `DELETE /api/comments/<id>` | 12.4 |
| `GET /api/notifications` | 13.1 |
| `PATCH /api/notifications/<id>/read` | 13.2 |
| `GET /api/boards/<id>/analytics` | 14.1 |
| `GET /api/calendar` | 43.1 |
| `POST /api/cards/<id>/time` | 40.1 |
| `GET /api/cards/<id>/time` | 40.2 |
| `GET /api/users/me/stats` | 41.1 |
| `PATCH /api/users/me/password` | 46.1 |
| `GET /api/activity` | 42.2 |
| `GET /api/boards/<id>/notes` | 44.1 |
| `POST /api/boards/<id>/notes` | 44.2 |
| `PATCH /api/notes/<id>` | 44.3 |
| `DELETE /api/notes/<id>` | 44.4 |
| `GET /api/companies` | 45.1 |
| `POST /api/companies` | 45.2 |
| `PATCH /api/companies/<id>` | 45.3 |
| `DELETE /api/companies/<id>` | 45.4 |
| `GET /api/search` | 47.1 |

### Every page has a task

| Page | Task |
|---|---|
| `/register` | 20 |
| `/login` | 21 |
| `/` (Dashboard) | 22 |
| `/boards/[id]` (Board Detail) | 23 |
| `CardDetailModal` | 24 |
| `/my-tasks` | 26 |
| `/profile` | 27 |
| `/activity` | 55 |
| `/calendar` | 54 |
| `/notes` | 56 |
| `/companies` | 57 |
| `/help` | 58 |
| `/settings` | 59 |
