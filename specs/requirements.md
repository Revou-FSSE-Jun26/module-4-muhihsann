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
1. WHEN an unauthenticated user opens `/`, `/boards/[id]`, `/my-tasks`, or `/profile` THE SYSTEM SHALL redirect to `/login`.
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

**User story:** As a board member, I want to add, rename, reorder, and remove columns so that the board matches my workflow.

**Acceptance criteria**
1. WHEN a member sends a name to `POST /api/boards/<id>/columns` THE SYSTEM SHALL create the column at the end of the board (`order` = current maximum + 1024, or 1024 for the first column) and return 201.
2. WHEN a member sends a new name to `PATCH /api/columns/<id>` THE SYSTEM SHALL update it and return 200.
3. WHEN a member calls `DELETE /api/columns/<id>` THE SYSTEM SHALL soft-delete the column and its cards and return 200.
4. WHEN a member sends a list of `{ id, order }` pairs with positive float orders to `PATCH /api/boards/<id>/columns/reorder` THE SYSTEM SHALL save the new orders and return the columns sorted by `order`.
5. WHEN a reorder request contains a column from another board or a non-positive order THE SYSTEM SHALL return 400.
6. WHEN a member uses the add-column form on `/boards/[id]` THE SYSTEM SHALL show the new column without a full page reload.

## R7. Card management

**User story:** As a board member, I want to create and edit cards so that each piece of work is tracked.

**Acceptance criteria**
1. WHEN a member sends a title to `POST /api/columns/<id>/cards` THE SYSTEM SHALL create the card at the end of the column (`order` = current maximum + 1024, or 1024 for the first card) and return 201. Optional fields are description, priority (`low`, `medium`, `high`, default `medium`), and assignee.
2. WHEN a member sends changes to `PATCH /api/cards/<id>` THE SYSTEM SHALL update title, description, priority, assignee, or completion and return 200.
3. WHEN a card is marked complete THE SYSTEM SHALL set `completed_at` to the current time, and WHEN it is marked incomplete THE SYSTEM SHALL clear it.
4. WHEN the assignee is not a member of the board THE SYSTEM SHALL return 400.
5. WHEN a member calls `DELETE /api/cards/<id>` THE SYSTEM SHALL soft-delete the card and return 200.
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
3. THE SYSTEM SHALL provide `BaseModal`, and every form (create board, add column, add card, add member) and `CardDetailModal` SHALL render inside it.
4. WHEN a `BaseModal` is open THE SYSTEM SHALL trap focus, close on Escape, and expose `role="dialog"` with a labelled title.
