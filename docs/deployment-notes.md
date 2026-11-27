# RevoTask: Deployment Notes

## Live services

| Part | Platform | URL |
|---|---|---|
| Flask API | Render (free web service, Gunicorn) | https://revotask-e268.onrender.com |
| PostgreSQL | Supabase (free project, Session pooler) | not public |
| Next.js app | Vercel | added when task 28 is done |

Health check: `GET https://revotask-e268.onrender.com/api/health` returns `200 {"data": {"status": "ok"}}`.

## Render service settings

| Setting | Value |
|---|---|
| Root Directory | `backend` |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `flask db upgrade && gunicorn "app:create_app()" --bind 0.0.0.0:$PORT --workers 2` |
| Instance type | Free |
| Python | 3.14 (Render's default at deploy time, the same version the tests run on locally) |

Environment variables (values live only in Render, never in the repo): `FLASK_APP`, `FLASK_ENV=production`, `SECRET_KEY`, `JWT_SECRET_KEY`, `DATABASE_URL`, `CORS_ORIGINS`. `backend/.env.example` lists them with placeholder values.

## Why Render and Supabase instead of Railway

The plan (design 8) was Railway for both the API and the database. The Railway trial had expired, so I deployed the API to Render's free plan and the database to Supabase's free plan. Nothing in the code changed: `config.py` already rewrites any `postgres://` or `postgresql://` URL for the psycopg 3 driver and adds `sslmode=require` in production. I did not use Render's own free PostgreSQL, because it is deleted 30 days after creation, which could fall before grading.

## Problems found on the first deploy, and fixes

| # | Symptom in the Render log | Cause | Fix |
|---|---|---|---|
| 1 | `connection to server at "2406:da14:…", port 5432 failed: Network is unreachable` | The Supabase **Direct** connection string resolves to IPv6, and Render's free services connect over IPv4 | Switched `DATABASE_URL` to the Supabase **Session pooler** string (`…pooler.supabase.com:5432`), which is IPv4 |
| 2 | `password authentication failed for user "postgres"` | The pooler needs the user `postgres.<project-ref>`. The host had been changed in the Direct string, but the user was still plain `postgres` | Copied the full Session pooler string again, with the project-ref user and the real password |
| 3 | My smoke test reported no `Access-Control-Allow-Origin` header | A bug in the test, not the API: Render's proxy sends header names in lowercase, and the test looked them up with exact capitals | Made the header lookup case-insensitive. CORS was correct all along: `http://localhost:3000` is allowed, other origins get no CORS headers |

The Session pooler was chosen over the Transaction pooler (port 6543) because transaction mode does not keep prepared statements between queries, and both psycopg 3 and Alembic migrations rely on a normal session.

## Live smoke test (2026-11-28)

`backend/scripts/smoke_live.py https://revotask-e268.onrender.com` made 34 checks against the live API, and all 34 passed:

- health (`200`), register (`201`), duplicate email (`409`), invalid body (`400`), login (`200`, 24-hour token), wrong password (`401`), no token (`401`), profile (`200`)
- board created with key `SMO` and role `admin`, two columns at order `1024` and `2048` with colours `gray` and `pink`
- card `SMO-1` created with priority `urgent` and due date `2026-12-08`, moved to Done, and still in Done after a fresh `GET /api/boards/<id>` (a page reload)
- invalid move (`column_id` not a UUID) gives `400`
- comments: `201` success, `400` missing content, `401` no token
- time entry, notifications, analytics, stats (45 minutes this week), activity, calendar, search, note, company: all `200`/`201`
- CORS preflight: `http://localhost:3000` allowed, `https://evil.example.com` refused
- every response used the `{ "data": ... }` or `{ "error": "..." }` envelope
- the test board was deleted at the end. The test user (`smoke-<random>@example.com`) stays in the database.

All three migrations (`82ab8a7b2933`, `5c1e7a9d2b40`, `ca1223fa11c2`) ran on PostgreSQL for the first time in this deploy. The smoke test used tables and columns from each of them (card codes, due dates, time entries, notes, companies), so they all applied.

## Postman check (2026-11-28)

`docs/postman/RevoTask.postman_collection.json` covers all 8 blueprints plus health and cleanup. Run with Newman (Postman's command-line runner) against the live URL: 32 requests, 76 assertions, 0 failed. How to run it in the Postman app and where to save the screenshot: `docs/postman/README.md`.

## Things to know

- **Cold starts.** A free Render service sleeps after 15 minutes without traffic. The first request after that takes about a minute. Before a demo or grading session, open `/api/health` once and wait for it to answer. The Playwright suite does the same in its global setup (a normal request with a long timeout, not `waitForTimeout`).
- **Supabase pausing.** A free Supabase project is paused after a week of low database activity. If the API starts failing to connect, open the Supabase dashboard and click **Resume project**. The data is kept.
- **Latency.** Write requests took 0.7–1.6 s in the smoke test. Each one makes several round trips to the database, and the database is in Tokyo (`ap-northeast-1`). Running the Render service in the same region (Singapore or Tokyo) would cut this. It is not needed for the app to work.
- **CORS.** `CORS_ORIGINS` is `http://localhost:3000` for now. When the frontend is on Vercel, add its URL (comma-separated, no trailing slash) and redeploy.
