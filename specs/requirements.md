# RevoTask: Requirements

This document lists what RevoTask must do. Each requirement has a user story and numbered acceptance criteria written in EARS form ("WHEN ... THE SYSTEM SHALL ..."). Every acceptance criterion is mapped to a Flask route or Next.js page in `design.md`, and to a task in `tasks.md`.

Roles and non-functional requirements are defined in `project-brief.md`.

---

## R1. User registration

**User story:** As a new user, I want to create an account so that I can start using boards.

**Acceptance criteria**
1. WHEN a user submits a name, a valid email, and a password of at least 8 characters to `POST /api/auth/register` THE SYSTEM SHALL create the user with a hashed password and return 201 with the user in `{ "data": ... }`, without any password field.
2. WHEN the email is already registered THE SYSTEM SHALL return 409 with `{ "error": "Email already registered" }`.
3. WHEN a field is missing or invalid THE SYSTEM SHALL return 400 with an `error` message and per-field `details`.
4. WHEN the user fills in the `/register` form THE SYSTEM SHALL validate it on the client and show field-level messages before any request is sent.
5. WHEN registration succeeds on `/register` THE SYSTEM SHALL show a success toast and redirect to `/login`.

## R2. User login

**User story:** As a registered user, I want to log in so that I can reach my boards.

**Acceptance criteria**
1. WHEN a user submits a correct email and password to `POST /api/auth/login` THE SYSTEM SHALL return 200 with `{ "data": { "token", "expires_in", "user" } }`, where the token expires after 24 hours.
2. WHEN the email is unknown or the password is wrong THE SYSTEM SHALL return 401 with the same message `"Invalid email or password"` in both cases.
3. WHEN login succeeds on `/login` THE SYSTEM SHALL store the token and user in `AuthContext` and redirect to `/`.
4. WHEN login fails on `/login` THE SYSTEM SHALL show the error message on the page and stay on `/login`.

## R3. Session and protected routes

**User story:** As a user, I want my session handled safely so that nobody else sees my data.

**Acceptance criteria**
1. WHEN an unauthenticated user opens `/`, `/boards/[id]`, `/my-tasks`, `/profile`, `/activity`, `/calendar`, `/notes`, `/companies`, `/help`, or `/settings` THE SYSTEM SHALL redirect to `/login`.
2. WHEN a user clicks Logout THE SYSTEM SHALL clear the token and redirect to `/login`, and protected pages SHALL redirect to `/login` afterwards.
3. WHEN any API call returns 401 THE SYSTEM SHALL log the user out and redirect to `/login`.
4. WHEN a request without a valid token reaches any API route other than register, login, or health THE SYSTEM SHALL return 401 with `{ "error": ... }`.
5. WHEN the page is reloaded THE SYSTEM SHALL keep the user logged in until the token expires.

## R4. Board management

**User story:** As a board member, I want to create and manage boards so that each project has its own space.

**Acceptance criteria**
1. WHEN a user sends a name to `POST /api/boards` THE SYSTEM SHALL create the board, make the creator its admin, and return 201.
2. WHEN a user calls `GET /api/boards` THE SYSTEM SHALL return only the non-deleted boards the user is a member of, each with the user's role.
3. WHEN an admin sends a new name to `PATCH /api/boards/<id>` THE SYSTEM SHALL update it and return 200.
4. WHEN an admin calls `DELETE /api/boards/<id>` THE SYSTEM SHALL soft-delete the board with its columns and cards and return 200.
5. WHEN a non-admin member tries to rename or delete a board THE SYSTEM SHALL return 403.
6. WHEN a user requests a board they are not a member of THE SYSTEM SHALL return 403, and WHEN the board does not exist or is deleted THE SYSTEM SHALL return 404.
7. WHEN a logged-in user opens `/` THE SYSTEM SHALL render the boards from `GET /api/boards` on the server, with a create-board form in a modal.

## R5. Board detail (Kanban view)

**User story:** As a board member, I want to see all columns and cards of a board at once so that I understand the state of the work.

**Acceptance criteria**
1. WHEN a member calls `GET /api/boards/<id>` THE SYSTEM SHALL return the board with its non-deleted columns sorted by `order`, each containing its non-deleted cards sorted by `order`.
2. WHEN a member opens `/boards/[id]` THE SYSTEM SHALL render the board on the server as a horizontal Kanban layout.
3. WHEN the board view is opened on a 375 px wide screen THE SYSTEM SHALL scroll the columns horizontally without cutting off or overlapping content.

## R6. Column management

**User story:** As a board administrator, I want to add, rename, reorder, and remove columns so that the board matches my team's workflow.

**Acceptance criteria**
1. WHEN an admin sends a name to `POST /api/boards/<id>/columns` THE SYSTEM SHALL create the column at the end of the board (`order` = current maximum + 1024, or 1024 for the first column) and return 201.
2. WHEN an admin sends a new name to `PATCH /api/columns/<id>` THE SYSTEM SHALL update it and return 200.
3. WHEN an admin calls `DELETE /api/columns/<id>` THE SYSTEM SHALL soft-delete the column and its cards and return 200.
4. WHEN an admin sends a list of `{ id, order }` pairs with positive float orders to `PATCH /api/boards/<id>/columns/reorder` THE SYSTEM SHALL save the new orders and return the columns sorted by `order`.
5. WHEN a reorder request contains a column from another board or a non-positive order THE SYSTEM SHALL return 400.
6. WHEN an admin uses the add-column form on `/boards/[id]` THE SYSTEM SHALL show the new column without a full page reload.

## R7. Card management

**User story:** As a board member, I want to create and edit cards so that each piece of work is tracked.

**Acceptance criteria**
1. WHEN a member sends a title to `POST /api/columns/<id>/cards` THE SYSTEM SHALL create the card at the end of the column (`order` = current maximum + 1024, or 1024 for the first card) and return 201. Optional fields are description, priority (`low`, `medium`, `high`, `urgent`, default `medium`), due date, and assignee. Admins and Users may both create cards (R19.2).
2. WHEN an admin sends changes to `PATCH /api/cards/<id>` THE SYSTEM SHALL update title, description, priority, due date, assignee, or completion and return 200.
3. WHEN a card is marked complete THE SYSTEM SHALL set `completed_at` to the current time, and WHEN it is marked incomplete THE SYSTEM SHALL clear it.
4. WHEN the assignee is not a member of the board THE SYSTEM SHALL return 400.
5. WHEN an admin calls `DELETE /api/cards/<id>` THE SYSTEM SHALL soft-delete the card and return 200.
6. WHEN a card is shown on the board THE SYSTEM SHALL show its priority with a colored `BaseBadge` that also contains the priority text.

## R8. Moving cards (drag-and-drop)

**User story:** As a board member, I want to drag cards between columns so that I can update progress quickly.

**Acceptance criteria**
1. WHEN `PATCH /api/cards/<id>/position` receives a `column_id` that is a valid UUID of a column on the same board, and an `order` that is a positive float THE SYSTEM SHALL move the card and return 200 with the updated card.
2. WHEN `column_id` is not a UUID or `order` is missing, zero, or negative THE SYSTEM SHALL return 400 from `CardPositionSchema`.
3. WHEN the target column belongs to a different board THE SYSTEM SHALL return 400.
4. WHEN a user drops a card on `/boards/[id]` THE SYSTEM SHALL move it in the UI immediately, compute its order as the midpoint between its new neighbours, and call `PATCH /api/cards/<id>/position`.
5. WHEN the position request fails THE SYSTEM SHALL return the card to its original column and position and show an error toast.
6. WHEN the page is reloaded after a successful move THE SYSTEM SHALL show the card in its new column and position.
7. WHEN the gap between neighbour orders is smaller than 1e-6 THE SYSTEM SHALL renumber that column's cards before saving the move.

## R9. Card comments

**User story:** As a board member, I want to discuss a card in comments so that context stays with the work.

**Acceptance criteria**
1. WHEN a member sends non-empty content to `POST /api/cards/<id>/comments` THE SYSTEM SHALL create the comment and return 201.
2. WHEN content is missing or blank THE SYSTEM SHALL return 400.
3. WHEN the request has no valid token THE SYSTEM SHALL return 401.
4. WHEN a member calls `GET /api/cards/<id>/comments` THE SYSTEM SHALL return the card's non-deleted comments, oldest first, each with author name.
5. WHEN the author sends new content to `PATCH /api/comments/<id>` THE SYSTEM SHALL update it and return 200.
6. WHEN the author calls `DELETE /api/comments/<id>` THE SYSTEM SHALL soft-delete it and return 200.
7. WHEN a user who is not the author tries to edit or delete a comment THE SYSTEM SHALL return 403.
8. WHEN a member clicks a card on `/boards/[id]` THE SYSTEM SHALL open `CardDetailModal`, which shows the card details and `CommentList` inside `BaseModal` and has a form that posts new comments.
9. WHEN the author clicks Edit on their own comment in `CardDetailModal` THE SYSTEM SHALL let them change it in place and save it. The Edit and Delete controls SHALL be hidden on other users' comments.

## R10. Notifications

**User story:** As a user, I want to be notified about changes that involve me so that I don't miss work.

**Acceptance criteria**
1. WHEN a user is assigned to a card, someone else comments on a card they created or are assigned to, or they are added to a board THE SYSTEM SHALL create a notification for them.
2. WHEN a user calls `GET /api/notifications?page=&per_page=` THE SYSTEM SHALL return their notifications newest first, with `items`, `page`, `per_page`, `total`, and `unread_count`. `page` defaults to 1, `per_page` to 20, and `per_page` is capped at 100.
3. WHEN `page` or `per_page` is not a positive integer THE SYSTEM SHALL return 400.
4. WHEN the owner calls `PATCH /api/notifications/<id>/read` THE SYSTEM SHALL mark it as read and return 200. WHEN another user calls it THE SYSTEM SHALL return 403.
5. WHEN a user is logged in THE SYSTEM SHALL fetch notifications on load and then every 30 seconds.
6. WHEN there are unread notifications THE SYSTEM SHALL show their count on `NotificationBell` in the header, and SHALL hide the count when it is 0.
7. WHEN the user opens the bell and clicks a notification THE SYSTEM SHALL mark it as read and lower the count.

## R11. Board analytics

**User story:** As a board administrator, I want to see board statistics so that I can monitor team progress.

**Acceptance criteria**
1. WHEN an admin calls `GET /api/boards/<id>/analytics` THE SYSTEM SHALL return the number of non-deleted cards per column, including columns with 0 cards.
2. THE SYSTEM SHALL return the number of cards on the board with `completed_at` inside the current week (Monday 00:00 UTC to now).
3. THE SYSTEM SHALL return, for each board member, the number of cards they created, cards assigned to them, and comments they wrote on this board.
4. THE SYSTEM SHALL compute all three values with SQLAlchemy joins and `group_by` in the analytics service, not by looping in Python.
5. WHEN a non-admin member calls the analytics route THE SYSTEM SHALL return 403.
6. WHEN an admin opens the board THE SYSTEM SHALL show an Analytics panel with these values, and SHALL hide it from non-admin members.

## R12. Board membership

**User story:** As a board administrator, I want to control who can access my board so that only my team sees it.

**Acceptance criteria**
1. WHEN a member calls `GET /api/boards/<id>/members` THE SYSTEM SHALL return the board's members with name, email, and role.
2. WHEN an admin sends a registered user's email to `POST /api/boards/<id>/members` THE SYSTEM SHALL add that user as a member and return 201.
3. WHEN the email is not registered THE SYSTEM SHALL return 404, and WHEN the user is already a member THE SYSTEM SHALL return 409.
4. WHEN an admin sends a role to `PATCH /api/boards/<id>/members/<user_id>` THE SYSTEM SHALL change the role and return 200.
5. WHEN an admin calls `DELETE /api/boards/<id>/members/<user_id>` THE SYSTEM SHALL remove the member and return 200.
6. WHEN the change would leave the board with no admin THE SYSTEM SHALL return 400.
7. WHEN a non-admin calls any add, change, or remove member route THE SYSTEM SHALL return 403.

## R13. My Tasks

**User story:** As a board member, I want to see all cards assigned to me so that I know what to work on.

**Acceptance criteria**
1. WHEN a user calls `GET /api/cards?assignee=me` THE SYSTEM SHALL return all non-deleted cards assigned to them on boards they belong to, each with board id, board name, and column name.
2. WHEN `assignee` is missing or not `me` THE SYSTEM SHALL return 400.
3. WHEN a user opens `/my-tasks` THE SYSTEM SHALL show the cards grouped under their board name, with a link to each board.
4. WHEN the user has no assigned cards THE SYSTEM SHALL show an empty state message.

## R14. Card search

**User story:** As a board member, I want to search cards on a board so that I can find one quickly.

**Acceptance criteria**
1. WHEN a user types in the search box on `/boards/[id]` THE SYSTEM SHALL update the input immediately and filter cards by title (case-insensitive) 300 ms after the last keystroke.
2. WHEN the search box is cleared THE SYSTEM SHALL show all cards again.
3. WHEN no card matches THE SYSTEM SHALL show a "No cards match" message.

## R15. User profile

**User story:** As a user, I want to update my name and email so that my profile is correct.

**Acceptance criteria**
1. WHEN a user calls `GET /api/users/me` THE SYSTEM SHALL return their id, name, email, and created_at, and SHALL NOT include any password or password hash.
2. WHEN a user sends name and/or email to `PATCH /api/users/me` THE SYSTEM SHALL update them and return 200.
3. WHEN the request contains `password` or any other unknown field THE SYSTEM SHALL return 400.
4. WHEN the new email belongs to another user THE SYSTEM SHALL return 409.
5. WHEN a user opens `/profile` THE SYSTEM SHALL pre-fill the form from `AuthContext`, and WHEN the update succeeds THE SYSTEM SHALL update `AuthContext` and show a success toast.

## R16. Health check

**User story:** As an operator, I want a health endpoint so that I can confirm the API is running.

**Acceptance criteria**
1. WHEN anyone calls `GET /api/health` without a token THE SYSTEM SHALL return 200 with `{ "data": { "status": "ok" } }`.

## R17. Consistent responses and error feedback

**User story:** As a user, I want clear feedback when something goes wrong so that I know what to do next.

**Acceptance criteria**
1. WHEN any API route succeeds THE SYSTEM SHALL return `{ "data": ... }`, and WHEN it fails THE SYSTEM SHALL return `{ "error": "..." }` with the matching HTTP status.
2. WHEN the frontend receives a non-2xx response THE SYSTEM SHALL throw an `ApiError` with `statusCode` and `message`.
3. WHEN an `ApiError` reaches a page THE SYSTEM SHALL show a toast message chosen by status code (401, 403, 404, 409, 5xx).
4. WHEN a create, update, or delete action succeeds THE SYSTEM SHALL show a success toast.

## R18. Shared UI components

**User story:** As a user, I want the app to look and behave the same everywhere so that it is easy to learn.

**Acceptance criteria**
1. THE SYSTEM SHALL provide `BaseButton` with `primary`, `secondary`, and `destructive` variants, and all pages including My Tasks and Profile SHALL use it for buttons.
2. THE SYSTEM SHALL provide `BaseBadge` with color variants.
3. THE SYSTEM SHALL provide `BaseModal`, and every form (create board, add column, add card, add member, note, company), the search palette, and `CardDetailModal` SHALL render inside it. Profile and Settings are full pages, not modals.
4. WHEN a `BaseModal` is open THE SYSTEM SHALL trap focus, close on Escape, and expose `role="dialog"` with a labelled title.

## R19. Board roles: Admin and User

**User story:** As a board administrator, I want people on my board to add and move work without being able to change or remove it, so that the board stays under control.

**Acceptance criteria**
1. THE SYSTEM SHALL give every board membership one of two roles: `admin`, shown as "Admin", or `member`, shown as "User". The board's creator is an Admin.
2. WHEN a User creates a card (`POST /api/columns/<id>/cards`) or moves one (`PATCH /api/cards/<id>/position`) THE SYSTEM SHALL allow it.
3. WHEN a User edits card details (`PATCH /api/cards/<id>`) or deletes a card (`DELETE /api/cards/<id>`) THE SYSTEM SHALL return 403.
4. WHEN a User creates, renames, recolours, reorders, or deletes a column THE SYSTEM SHALL return 403.
5. WHEN an Admin performs any card, column, board, member, or analytics action THE SYSTEM SHALL allow it.
6. THE SYSTEM SHALL let every member comment and log time, and SHALL keep editing and deleting a comment limited to its author for both roles (R9.7).
7. WHEN a User opens a board THE SYSTEM SHALL hide the controls they cannot use (column menus, the add-column button, the card delete button) and show card fields read-only in `CardDetailModal`, except Status, comments, and Log time.

## R20. Card numbers, due dates, priority, and column colours

**User story:** As a board member, I want each card to carry a short code, a due date, and a clear priority so that the team can refer to it and plan around it.

**Acceptance criteria**
1. WHEN a board is created THE SYSTEM SHALL set its `key` to the first three letters of the first word of its name in capitals (for example "Website Redesign" gives `WEB`), padded with `X` when the word is shorter. An Admin MAY change the key to 2–5 letters A–Z with `PATCH /api/boards/<id>`.
2. WHEN a card is created THE SYSTEM SHALL give it the next number on its board, starting at 1 and never reused, and return `code` as `<key>-<number>` (for example `WEB-145`).
3. THE SYSTEM SHALL accept priority `low`, `medium`, `high`, or `urgent`, and return 400 for any other value.
4. THE SYSTEM SHALL accept an optional `due_date` in `YYYY-MM-DD` form when a card is created or updated, and return 400 for an invalid date.
5. WHEN `GET /api/boards/<id>` returns cards THE SYSTEM SHALL include each card's `comment_count` without adding a query per card (NFR-2).
6. WHEN a card is shown on the board THE SYSTEM SHALL show its code, priority badge, due date (in red when past due and not completed), assignee avatar, comment count, and created date.
7. WHEN a column is created THE SYSTEM SHALL give it the next colour in the order `gray`, `pink`, `green`, `peach`, `blue`, `violet`. An Admin MAY change it with `PATCH /api/columns/<id>`, and the column's header pill SHALL use that colour.

## R21. Time tracking

**User story:** As a board member, I want to log the time I spend on a card so that the team can see where the week went.

**Acceptance criteria**
1. WHEN a board member sends `minutes` (a whole number from 1 to 1440) and an optional `note` to `POST /api/cards/<id>/time` THE SYSTEM SHALL record a time entry for them on that card and return 201.
2. WHEN `minutes` is missing, not a whole number, or outside 1–1440 THE SYSTEM SHALL return 400, and WHEN the user is not a board member THE SYSTEM SHALL return 403.
3. WHEN a member calls `GET /api/cards/<id>/time` THE SYSTEM SHALL return the card's entries newest first with author names, plus `total_minutes` and `my_week_minutes`.
4. WHEN a member opens `CardDetailModal` THE SYSTEM SHALL show a Log time field and the minutes they logged on that card this week.

## R22. Dashboard statistics

**User story:** As a user, I want a quick summary of my workload when I open the app so that I know where things stand.

**Acceptance criteria**
1. WHEN a user calls `GET /api/users/me/stats` THE SYSTEM SHALL return `active_users` (distinct members of their boards, themselves included), `active_projects` (their active boards), `total_tasks` (active cards on those boards), `pending_tasks` (those cards without `completed_at`), and `time_tracked_week_minutes` (their own time entries since Monday 00:00 UTC).
2. THE SYSTEM SHALL compute the statistics with SQL aggregates in a fixed number of queries, whatever the number of boards and cards (DB-11).
3. WHEN a user opens `/` or `/boards/[id]` THE SYSTEM SHALL show the five values as stat cards, each with a View Details link: Active Users to `/activity`, Active Projects to the boards list on `/`, Number of Tasks, Pending Tasks, and Time Tracked to `/my-tasks`.

## R23. Activity feed

**User story:** As a board member, I want to see what changed on my boards so that I can catch up quickly.

**Acceptance criteria**
1. WHEN a card is created, moved to another column, or completed, a comment is added, or a member is added to a board, THE SYSTEM SHALL record an activity with the actor, board, card (if any), type, and time.
2. WHEN a user calls `GET /api/activity?page=&per_page=` THE SYSTEM SHALL return activities on boards they belong to, newest first, with the same pagination rules and 400 errors as notifications (R10.2, R10.3).
3. WHEN a user opens `/activity` THE SYSTEM SHALL list activities grouped by day, and the sidebar's Recent Activities SHALL show the newest three.

## R24. Calendar

**User story:** As a board member, I want to see due dates on a calendar so that I can plan the month.

**Acceptance criteria**
1. WHEN a user calls `GET /api/calendar?from=&to=` with dates in `YYYY-MM-DD` form at most 62 days apart THE SYSTEM SHALL return active cards due in that range on boards they belong to, each with board name, column name, and column colour. An optional `board_id` limits the result to one board.
2. WHEN `from` or `to` is missing or invalid, `to` is before `from`, or the range is longer than 62 days THE SYSTEM SHALL return 400, and WHEN `board_id` is a board they are not a member of THE SYSTEM SHALL return 403.
3. WHEN a user opens `/calendar`, or the Calendar tab on `/boards/[id]`, THE SYSTEM SHALL show a Monday-first month grid with cards as chips on their due dates, today highlighted, Previous, Next, and Today controls, and a list of the selected day's cards.

## R25. Timeline view

**User story:** As a board member, I want a timeline of a board's cards so that I can see how work overlaps.

**Acceptance criteria**
1. WHEN a user opens the Timeline tab on `/boards/[id]` THE SYSTEM SHALL show one row per card with a bar from its created date to its due date, coloured by its column, and a marker for today.
2. WHEN a card has no due date THE SYSTEM SHALL show it with the label "No due date" instead of a bar.

## R26. Notes

**User story:** As a board member, I want to keep free-form notes on a board so that decisions and context are not lost.

**Acceptance criteria**
1. WHEN a board member calls `GET /api/boards/<id>/notes` THE SYSTEM SHALL return the board's active notes, newest first, with author names.
2. WHEN a board member sends a `title` (1–200 characters) and `content` (up to 20 000 characters) to `POST /api/boards/<id>/notes` THE SYSTEM SHALL create the note and return 201, and SHALL return 400 for invalid fields.
3. WHEN the note's author or a board Admin calls `PATCH` or `DELETE /api/notes/<id>` THE SYSTEM SHALL update or soft-delete the note, and WHEN anyone else does THE SYSTEM SHALL return 403.
4. WHEN a user opens `/notes` THE SYSTEM SHALL let them pick a board, read its notes, and create or edit notes in `BaseModal`.

## R27. Companies

**User story:** As a user who works for several clients, I want to group my boards by company so that each client's work is together.

**Acceptance criteria**
1. WHEN a user sends a `name` (1–100 characters) to `POST /api/companies` THE SYSTEM SHALL create a company they own and return 201.
2. WHEN a user calls `GET /api/companies` THE SYSTEM SHALL return the companies they own, each with the linked boards they belong to.
3. WHEN the owner calls `PATCH` or `DELETE /api/companies/<id>` THE SYSTEM SHALL rename or soft-delete the company, and deleting SHALL unlink its boards. WHEN anyone else does THE SYSTEM SHALL return 403.
4. WHEN a board Admin sends `company_id` to `PATCH /api/boards/<id>` THE SYSTEM SHALL link the board to that company if they own it, accept `null` to unlink, and return 400 otherwise.
5. WHEN a user opens `/companies` THE SYSTEM SHALL list their companies with linked boards, and let them create, rename, and delete companies in `BaseModal`.

## R28. Help Center

**User story:** As a new user, I want a help page so that I can learn the app without asking someone.

**Acceptance criteria**
1. WHEN a user opens `/help` THE SYSTEM SHALL show sections for getting started, board roles (Admin and User), keyboard shortcuts, and contact.

## R29. Settings and password change

**User story:** As a user, I want to change my password so that I can keep my account secure.

**Acceptance criteria**
1. WHEN a user sends `current_password` and `new_password` (at least 8 characters) to `PATCH /api/users/me/password` and the current password is correct THE SYSTEM SHALL store the new password hash and return 200.
2. WHEN the current password is wrong THE SYSTEM SHALL return 400 with a `current_password` field error, and WHEN the new password is too short or equal to the current one THE SYSTEM SHALL return 400.
3. WHEN a user opens `/settings` THE SYSTEM SHALL show a change-password form with current, new, and confirm fields, check on the client that new and confirm match, and show a success toast.

## R30. Global search

**User story:** As a user, I want one search box for everything so that I can jump to any board or card.

**Acceptance criteria**
1. WHEN a user calls `GET /api/search?q=` with 2–100 characters THE SYSTEM SHALL return up to 20 results: boards whose name matches and cards whose title or code matches, case-insensitive, on boards they belong to.
2. WHEN `q` is missing, shorter than 2 characters, or longer than 100 THE SYSTEM SHALL return 400.
3. WHEN a user presses Ctrl+K (⌘K on macOS) or clicks Search in the sidebar THE SYSTEM SHALL open a search palette in `BaseModal` that queries 300 ms after the last keystroke and opens the chosen board or card.

## R31. Priority filter

**User story:** As a board member, I want to filter cards by priority so that I can focus on what matters now.

**Acceptance criteria**
1. WHEN a user selects one or more priorities in the board's Filter menu THE SYSTEM SHALL show only cards with those priorities, combined with any search text (R14), and show "No cards match" when none do.
2. WHILE a search or filter is active THE SYSTEM SHALL turn off dragging and tell the user to clear it to move cards.

## R32. Navigation shell

**User story:** As a user, I want every part of the app one click away so that I never get lost.

**Acceptance criteria**
1. THE SYSTEM SHALL show a sidebar with the workspace name, Search, Overview, Activity, Task (the board opened most recently), Calendar, Notes, Companies, More (opening My Tasks and Profile), Recent Activities, Group Collections (the user's boards, with a New board button), Help Center, Settings, and a user menu with Profile, Settings, and Log out.
2. WHEN the screen is narrower than 860 px THE SYSTEM SHALL hide the sidebar behind a menu button and open it as a sliding drawer.
3. THE SYSTEM SHALL show a top bar with breadcrumbs, board member avatars, `NotificationBell`, a Help button, and a Create Task button that opens the add-card form.
4. THE SYSTEM SHALL fill the browser window with no outer margin, and keep the sidebar in view while the page scrolls.

## R33. Theme and motion

**User story:** As a user, I want the board to feel smooth and calm so that moving work around is pleasant.

**Acceptance criteria**
1. THE SYSTEM SHALL use the Iris colour scheme for brand colour (buttons, the active menu item, focus rings, today markers). Column and priority colours stay fixed (R20).
2. WHEN a user drags a card THE SYSTEM SHALL lift it with a tilt of at most 5° and a shadow, show a dashed placeholder where it will land, slide the other cards out of the way, and tint the target column.
3. WHEN a card's status is changed in `CardDetailModal` THE SYSTEM SHALL animate the card from its old column to the new one.
4. WHEN a move fails THE SYSTEM SHALL animate the card back to its original place and shake it once, in addition to the toast (R8.5).
5. WHEN a column's card count changes THE SYSTEM SHALL briefly scale the count, and WHEN a card is created THE SYSTEM SHALL slide it in.
6. WHEN the user's system asks for reduced motion THE SYSTEM SHALL skip these animations.
