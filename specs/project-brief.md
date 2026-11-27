# RevoTask: Project Brief

## Overview

RevoTask is a Trello-like task manager for small teams. A team creates a board, splits work into columns such as "To Do", "In Progress", and "Done", and moves cards between them by drag-and-drop. Team members discuss work in card comments, get notified when something changes for them, and see all their assigned cards in one list. Board administrators control who can access a board and watch team progress through analytics.

I am building RevoTask as two deployed services: a Flask REST API backed by PostgreSQL, and a Next.js frontend. I use AI tools (Kiro and Kiro CLI) to write specs, generate code, and generate tests. I review every output against my own guidelines in `/guidelines` before committing it.

## User roles

| Role | Who | What they can do |
|---|---|---|
| **Board member** (shown as **User**) | Any registered user added to a board | View the board. Create cards and move them between columns. Comment on cards and edit or delete their own comments. Log time. Write board notes. See their assigned cards in My Tasks. Receive notifications. Cannot edit card details, delete cards, or change columns. |
| **Board administrator** (shown as **Admin**) | The user who created the board, or a User promoted by an Admin | Full access: everything a User can do, plus edit and delete cards, create, rename, recolour, reorder, and delete columns, rename and delete the board, add and remove members, change roles, view board analytics, and delete other people's notes. |

Roles are per board. The same user can be admin on one board and member on another.

## Core features

1. **Authentication.** Users register with name, email, and password, and log in to get a JWT that expires after 24 hours. Every page except Register and Login needs a valid session.
2. **Boards.** Users create, list, rename, and delete boards. The dashboard shows every board the user belongs to.
3. **Columns.** Users add, rename, delete, and reorder columns on a board.
4. **Cards.** Users create cards with a title, description, priority, and optional assignee, then edit them, mark them complete, and delete them.
5. **Drag-and-drop.** Users drag a card to another column or position. The UI updates immediately, saves the move, and reverts if the save fails. The new position survives a page reload.
6. **Comments.** Users comment on cards. Only the author can edit or delete a comment.
7. **Notifications.** Users are notified when they are assigned a card, when someone comments on their card, and when they are added to a board. A bell in the header shows the unread count and refreshes every 30 seconds.
8. **My Tasks.** One page lists every card assigned to the user, grouped by board.
9. **Card search.** A search box on the board filters cards by title as the user types, with a 300 ms debounce.
10. **Profile.** Users update their name and email.
11. **Analytics.** Admins see cards per column, cards completed this week, and per-member activity.
12. **Membership.** Admins add members by email, remove them, and change their role.
13. **Roles.** Admins have full access. Users can add and move cards, but cannot edit card details, delete cards, or change columns.
14. **Card details.** Cards carry a code such as WEB-145, a due date, an Urgent priority, and a comment count.
15. **Time tracking.** Members log minutes on cards, and the dashboard shows time tracked this week.
16. **Dashboard statistics.** Active users, active projects, number of tasks, pending tasks, and time tracked.
17. **Activity, Calendar, and Timeline.** An activity feed, a month calendar of due dates, and a timeline of each board.
18. **Notes and Companies.** Board notes, and client companies that boards can be grouped under.
19. **Search, Help, and Settings.** Ctrl+K search across boards and cards, a Help Center, and a Settings page to change your password.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js (App Router), React, TypeScript, Tailwind CSS, react-hot-toast |
| Backend | Flask, SQLAlchemy, Flask-Migrate, Flask-JWT-Extended, Marshmallow, Flask-CORS, python-dotenv |
| Database | PostgreSQL (production), SQLite in-memory (tests) |
| Testing | pytest, React Testing Library with Jest, Playwright |
| Deployment | Render (Flask API, served by Gunicorn), Supabase (PostgreSQL), Vercel (Next.js). Railway was the first plan (see CHANGELOG C-23). |
| AI tools | Kiro (specs, steering, code generation), Kiro CLI (tests and documentation) |

## Non-functional requirements

| ID | Category | Requirement | How it is checked |
|---|---|---|---|
| NFR-1 | Security | Passwords are stored only as hashes. Every route except register, login, and health requires a valid JWT. Users can only reach boards they belong to. No secrets are committed to the repo. | pytest 401/403 tests; repo scan for `.env` files |
| NFR-2 | Performance | Card moves update the UI immediately (optimistic). `GET /api/boards/<id>` loads the whole board with a fixed number of queries regardless of card count. API p95 latency is under 500 ms for a board with 200 cards. | Query count check in pytest; manual timing on the live API |
| NFR-3 | Responsiveness | Every page is usable from a 375 px wide phone screen to desktop, with no cut-off or overlapping content. | DevTools device mode screenshots (iPhone SE, desktop) |
| NFR-4 | Reliability | Card positions persist across reloads. A failed move restores the previous position. The E2E suite has no fixed sleeps. | Playwright Kanban journey; grep for `waitForTimeout` |
| NFR-5 | Maintainability | Code follows `/guidelines`: one blueprint per feature with routes, service, and schema files, plus shared UI components. | Violation report; code review per commit |
| NFR-6 | Accessibility | All actions work with a keyboard. Modals trap focus and close on Escape. Icon buttons have labels. | React Testing Library role queries; manual keyboard pass |

## Out of scope (for this version)

- Real-time updates over WebSockets (polling is used instead).
- File attachments on cards.
- Password reset by email. Changing a known password is in scope (R29).
- Email delivery of notifications.
