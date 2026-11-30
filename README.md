# RevoTask

RevoTask is a Trello-like task manager for small teams. A team creates a board, splits work into columns such as To Do, In Progress, and Done, and moves cards between them by drag-and-drop. Members discuss cards in comments, log the time they spend, get notified when something involves them, and see all their assigned cards in one list. Board admins control who can access a board and follow progress through analytics.

I built RevoTask through a spec-first, AI-assisted workflow: I wrote the brief and the coding guidelines myself, used Kiro to generate and iterate the specs and the code, and reviewed every output against my guidelines before committing it.

| | |
|---|---|
| **Live API** | https://revotask-e268.onrender.com (health: [`/api/health`](https://revotask-e268.onrender.com/api/health)) |
| **Live app** | https://revotask-ihsan.vercel.app (create an account on the register page) |
| **Specs** | [`specs/`](specs/): brief, requirements, design, tasks, CHANGELOG |
| **Guidelines** | [`guidelines/`](guidelines/): frontend, backend, database |

> The free API server sleeps after 15 idle minutes. The first request after that takes about a minute while it wakes up.

## Status

| Part | State |
|---|---|
| Specs and guidelines | Done: 33 requirements with 150 acceptance criteria, 49 guidelines, 48 CHANGELOG refinements |
| Flask API | Done and deployed: 12 blueprints, 45 routes, 270 pytest tests passing |
| Next.js frontend | Done and deployed on Vercel: every page, with drag-and-drop, roles, and the phone layout ([screenshots](#screenshots)) |
| Playwright E2E against the live app | Done: 21 passed, 9 skipped by design, 0 `waitForTimeout` ([report](#playwright-report)) |

This README is updated as each part ships.

---

## Users and roles

Roles are set per board. The same person can be Admin on one board and User on another.

| Role | Can do |
|---|---|
| **Admin** (the board's creator, or anyone an Admin promotes) | Everything: edit and delete cards, manage columns, rename or delete the board, manage members, view analytics |
| **User** | View the board, create cards and move them between columns, comment, log time, write notes. Cannot edit card details, delete cards, or change columns. |

Editing or deleting a comment is limited to its author for both roles.

## Features

**Built and live in the API**
- **Authentication:** registration with hashed passwords, and login that returns a JWT valid for 24 hours. Every route except register, login, and health needs a valid token.
- **Boards, columns, and cards:** full create, read, update, and delete. Deleted items are soft-deleted, so history is kept.
- **Drag-and-drop ordering with FLOAT positions:** a moved card gets the midpoint between its new neighbours, so a move updates one row. If two positions get closer than 1e-6, the column is renumbered in the same transaction. Moves are validated by `CardPositionSchema` (`column_id` must be a UUID, `order` a positive float).
- **Card details:** a short code per board (for example `WEB-145`, numbered by an atomic counter), due date, priority (Low, Medium, High, Urgent), assignee, completion, and comment count.
- **Comments:** list, add, edit, and delete, with owner-only edit and delete.
- **Notifications:** created when you are assigned a card, when someone comments on your card, and when you are added to a board. The list is paginated with `page` and `per_page` and returns an unread count across all pages.
- **Analytics (Admin only):** cards per column, cards completed this week, and per-member activity, all counted by SQL joins and `GROUP BY`.
- **Membership:** add members by email, change roles, remove members, with a guard that keeps at least one Admin.
- **Time tracking and dashboard stats:** log minutes on a card, and see active users, active projects, total and pending tasks, and time tracked this week.
- **Activity feed, calendar, notes, companies, global search, and password change.**

**Planned in the frontend** (see [`specs/requirements.md`](specs/requirements.md) R1–R33)
- Dashboard, Board Detail (Kanban, Timeline, and Calendar views), Card Detail modal with comments, My Tasks, Profile, Register, Login, Activity, Calendar, Notes, Companies, Help, and Settings pages
- Native HTML5 drag-and-drop with an optimistic update, a tilted "lifted" card, and rollback if the save fails
- Notification bell polling every 30 seconds with an unread badge
- Card search with a 300 ms debounce, a priority filter, and Ctrl+K search across boards and cards
- Iris colour theme, mobile layout with a sliding sidebar, and reduced-motion support

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js (App Router), React, TypeScript, Tailwind CSS, react-hot-toast, lucide-react |
| Backend | Flask, SQLAlchemy, Flask-Migrate (Alembic), Flask-JWT-Extended, Marshmallow, Flask-CORS, python-dotenv, Gunicorn, psycopg 3 |
| Database | PostgreSQL in production (Supabase), SQLite for local development and tests |
| Testing | pytest, React Testing Library with Jest, Playwright |
| Deployment | Render (API), Supabase (PostgreSQL), Vercel (frontend) |
| AI tools | Kiro (specs, steering, code generation, review), Kiro CLI (planned for frontend tests and final documentation) |

Railway was the original plan for the API and database. My Railway trial had expired at deploy time, so I moved to Render and Supabase without code changes (CHANGELOG C-23, [`docs/deployment-notes.md`](docs/deployment-notes.md)).

## Non-functional requirements

From [`specs/project-brief.md`](specs/project-brief.md):

| ID | Requirement |
|---|---|
| NFR-1 Security | Hashed passwords, JWT on every non-public route, board-level access checks, no secrets in the repo |
| NFR-2 Performance | The board view loads in a fixed number of queries whatever the card count (7 queries; a test checks that 1 card and 100 cards cost the same) |
| NFR-3 Responsiveness | Usable from a 375 px phone to desktop, with no cut-off or overlapping content |
| NFR-4 Reliability | Card positions survive reloads, failed moves roll back, and the E2E suite has no fixed sleeps |
| NFR-5 Maintainability | Code follows [`guidelines/`](guidelines/): one blueprint per feature with `routes.py`, `service.py`, and `schema.py` |
| NFR-6 Accessibility | Keyboard access for all actions, focus-trapped modals, labelled icon buttons |

---

## AI workflow

1. **Brief.** I wrote the project brief, user roles, and non-functional requirements ([`specs/project-brief.md`](specs/project-brief.md)).
2. **Guidelines before code.** I wrote [`guidelines/frontend.md`](guidelines/frontend.md), [`backend.md`](guidelines/backend.md), and [`database.md`](guidelines/database.md) before generating any code. Each guideline has a Rule, a Rationale, and an Example, and each file owns one layer so the rules don't overlap. Steering files in [`.kiro/steering/`](.kiro/steering/) load them into Kiro whenever it touches Python or TypeScript files.
3. **Specs with Kiro.** Kiro generated `requirements.md`, `design.md`, and `tasks.md`. I reviewed each draft against the guidelines and fixed every contradiction I found. Every requirement has acceptance criteria, every criterion maps to a route or page in the design, and every route and page has a task. A script checks this traceability.
4. **Refinement log.** [`specs/CHANGELOG.md`](specs/CHANGELOG.md) records 23 refinements, each with a before and an after and the reason. Examples: a guideline example that passed `card.id` in the wrong argument position (C-13), an eager-load example that would have shown deleted cards (C-08), and a model name that clashed with `db.Column` (C-07).
5. **Code with review.** Kiro generated each blueprint, and I reviewed it against the guidelines before committing. Each commit was shown to me as a preview first (what changes, why, and which guideline it follows), and I approved it before it went in.
6. **Violations.** [`docs/violation-report.md`](docs/violation-report.md) lists the guideline violations found in generated code, each with the guideline it breaks, the code before, the fix, and the test that proves it. When review showed a guideline itself was wrong, I logged it in the CHANGELOG instead.
7. **Tests.** Backend tests were generated and reviewed right after each blueprint, not at the end (270 pytest tests). Kiro CLI is planned for generating and refining the frontend React Testing Library and Playwright suites and the final documentation.

---

## Project structure

```
RevoTask/
├── specs/            project brief, requirements, design, tasks, CHANGELOG
├── guidelines/       frontend.md, backend.md, database.md
├── .kiro/steering/   steering files that load the guidelines into Kiro
├── docs/             violation report, deployment notes, Postman collection
├── backend/          Flask API
│   ├── app/
│   │   ├── blueprints/   auth, boards, columns, cards, comments, notifications, analytics, users,
│   │   │                 activity, notes, companies, search (each: routes.py, service.py, schema.py)
│   │   ├── models/       SQLAlchemy models (UUID keys, timestamps, soft delete, FLOAT order)
│   │   └── utils/        response envelope, permissions, ordering, counts, dates
│   ├── migrations/       Flask-Migrate (reviewed by hand before every upgrade)
│   ├── tests/            pytest suite
│   └── scripts/          live smoke test
└── frontend/         Next.js app (in progress)
```

## API at a glance

Every response uses one envelope: `{ "data": ... }` on success, `{ "error": "message" }` on failure (plus `"details"` for validation errors).

| Blueprint | Routes |
|---|---|
| auth | `POST /api/auth/register`, `POST /api/auth/login` |
| users | `GET`, `PATCH /api/users/me`, `GET /api/users/me/stats`, `PATCH /api/users/me/password` |
| boards | `POST`, `GET /api/boards`, `GET`, `PATCH`, `DELETE /api/boards/<id>`, member routes under `/api/boards/<id>/members` |
| columns | `POST /api/boards/<id>/columns`, `PATCH`, `DELETE /api/columns/<id>`, `PATCH /api/boards/<id>/columns/reorder` |
| cards | `POST /api/columns/<id>/cards`, `PATCH`, `DELETE /api/cards/<id>`, `PATCH /api/cards/<id>/position`, `GET /api/cards?assignee=me`, `GET /api/calendar`, time entries under `/api/cards/<id>/time` |
| comments | `GET`, `POST /api/cards/<id>/comments`, `PATCH`, `DELETE /api/comments/<id>` |
| notifications | `GET /api/notifications?page=&per_page=`, `PATCH /api/notifications/<id>/read` |
| analytics | `GET /api/boards/<id>/analytics` |
| activity, notes, companies, search | `GET /api/activity`, notes under `/api/boards/<id>/notes` and `/api/notes/<id>`, `/api/companies`, `GET /api/search?q=` |

The full contract (auth level, request body, success and error codes per route) is in [`specs/design.md`](specs/design.md) section 5.

---

## Run it locally

### Backend (Flask API)

You need Python 3.14, the version the project is developed, tested, and deployed on.

```bash
git clone https://github.com/muhihsann/RevoTask.git
cd RevoTask/backend

# create and activate a virtual environment
python -m venv .venv
.venv\Scripts\activate          # Windows (PowerShell)
source .venv/bin/activate       # macOS / Linux

pip install -r requirements.txt

# configure the environment
cp .env.example .env            # Windows: copy .env.example .env
```

Edit `.env`:
- **`DATABASE_URL`:** a PostgreSQL URL, or `sqlite:///local.db` for a quick local database with no setup.
- **`SECRET_KEY` and `JWT_SECRET_KEY`:** two different random values. Generate each with `python -c "import secrets; print(secrets.token_hex(32))"`.
- Leave `FLASK_APP=app:create_app`, `FLASK_ENV=development`, and `CORS_ORIGINS=http://localhost:3000`.

Then apply the migrations and start the server:

```bash
flask db upgrade
flask run
```

The API runs at http://127.0.0.1:5000. Check http://127.0.0.1:5000/api/health.

### Frontend (Next.js)

```bash
cd frontend
npm install
cp .env.example .env.local   # set NEXT_PUBLIC_API_BASE_URL and API_BASE_URL to the API URL
npm run dev                  # http://localhost:3000
```

---

## Run the tests

### Backend: pytest

From `backend/` with the virtual environment active:

```bash
pytest -v
```

270 tests run on an in-memory SQLite database and need no setup. The comments tests cover the required cases first: `201` success, `400` missing content, `401` unauthenticated, and `403` editing someone else's comment ([`backend/tests/test_comments.py`](backend/tests/test_comments.py)).

### Live API checks

```bash
# 34 checks against the deployed API (standard library only)
python backend/scripts/smoke_live.py https://revotask-e268.onrender.com

# Postman collection: 32 requests across all blueprints, 76 assertions
npx newman run docs/postman/RevoTask.postman_collection.json --timeout-request 120000
```

How to run the collection in the Postman app is in [`docs/postman/README.md`](docs/postman/README.md).

### Frontend: React Testing Library and Playwright

```bash
cd frontend
npm test                                   # 228 React Testing Library tests
npx playwright install                     # once, downloads Chromium and WebKit
E2E_BASE_URL=https://revotask-ihsan.vercel.app npx playwright test
npx playwright show-report                 # opens the HTML report
```

The suite makes its own users and boards through the API, so it doesn't depend on the demo workspace. On Windows PowerShell set the URL first with `$env:E2E_BASE_URL="https://revotask-ihsan.vercel.app"`.

---

## Screenshots

### Dashboard

![Dashboard](docs/screenshots/dashboard.png)

### Board

![Board](docs/screenshots/board-detail.png)

### Moving a card

![Dragging a card to another column](docs/screenshots/drag.png)

### Timeline

![Board timeline](docs/screenshots/timeline.png)

### Card details

![Card details with comments and time](docs/screenshots/card-modal.png)

### Members and analytics

| | |
|---|---|
| ![Board members](docs/screenshots/members.png) | ![Board analytics](docs/screenshots/analytics.png) |

### My Tasks

![My Tasks](docs/screenshots/my-tasks.png)

### Profile and settings

| | |
|---|---|
| ![Profile](docs/screenshots/profile.png) | ![Settings](docs/screenshots/settings.png) |

### Help Center

![Help Center](docs/screenshots/help.png)

### Calendar

![Calendar](docs/screenshots/calendar.png)

### Activity

![Activity](docs/screenshots/activity.png)

### Notes and companies

| | |
|---|---|
| ![Notes](docs/screenshots/notes.png) | ![Companies](docs/screenshots/companies.png) |

### Search

![Search](docs/screenshots/search.png)

### Notifications

![Notifications](docs/screenshots/notification-bell.png)

### Login and register

| | |
|---|---|
| ![Login](docs/screenshots/login.png) | ![Register](docs/screenshots/register.png) |

### On a phone

<img src="docs/screenshots/mobile.png" alt="Dashboard on a phone" width="320"> <img src="docs/screenshots/mobile-board.png" alt="Board on a phone" width="320">

The board scrolls sideways inside its own strip. The page itself doesn't (R5.3).

### Playwright report

![Playwright HTML report](docs/screenshots/playwright-report.png)

21 passed, 0 failed on the live Vercel URL. The 9 skipped tests are by design: the drag journey runs on the desktop project (it needs a mouse), and the phone layout check runs on the phone project. The full report is in [`frontend/playwright-report/`](frontend/playwright-report/).

The Postman run is added when I export it.

---

## Documentation

| Document | What it covers |
|---|---|
| [`specs/project-brief.md`](specs/project-brief.md) | Overview, roles, features, tech stack, non-functional requirements |
| [`specs/requirements.md`](specs/requirements.md) | 33 requirements with acceptance criteria |
| [`specs/design.md`](specs/design.md) | Architecture, data model, API contract, frontend design, traceability matrix |
| [`specs/tasks.md`](specs/tasks.md) | Implementation tasks mapped to routes, pages, criteria, and guidelines |
| [`specs/CHANGELOG.md`](specs/CHANGELOG.md) | Every refinement of AI-generated specs and guidelines, with before and after |
| [`docs/violation-report.md`](docs/violation-report.md) | Guideline violations found in generated code, with fixes |
| [`docs/deployment-notes.md`](docs/deployment-notes.md) | Hosting setup, first-deploy problems and fixes, live test results |
