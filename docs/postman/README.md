# Postman collection: RevoTask API (live)

`RevoTask.postman_collection.json` checks every blueprint against the deployed API at `https://revotask-e268.onrender.com`: health, auth, users, boards, columns, cards, comments, notifications, analytics, and a cleanup step. It has 32 requests and 76 assertions, and every response is also checked for the `{ "data": ... }` / `{ "error": "..." }` envelope.

The run registers a fresh user (`postman-<timestamp>@example.com`), logs in, stores the token, builds a board with two columns and a card, moves the card, and deletes the board at the end. You don't need to type anything in.

## Run it in Postman

1. **Wake the server first.** Open https://revotask-e268.onrender.com/api/health in a browser and wait until it shows `{"data":{"status":"ok"}}`. A free Render service sleeps after 15 idle minutes, and the first request can take about a minute.
2. In Postman: **Import** → drop in `RevoTask.postman_collection.json`.
3. Right-click the collection **RevoTask API (live)** → **Run collection** → keep the order as it is → **Run RevoTask API (live)**.
4. Take a screenshot of the results page (all requests green, 0 failed) and save it as `docs/screenshots/postman-runner.png`.
5. For the README you can also screenshot single requests: open `0 · health › GET /health`, `1 · auth › POST /auth/register`, and `1 · auth › POST /auth/login`, click **Send**, and capture the response pane.

The register and login requests are public. Every other request uses the token that the login step saves in the collection variables. Requests named "→ 400", "→ 401", or "→ 409" are meant to fail with that status, and their tests check that they do.

## Run it from the command line

```bash
npx newman run docs/postman/RevoTask.postman_collection.json --timeout-request 120000
```

Last run (2026-11-28): 32 requests, 76 assertions, 0 failed. The first request took 47 s (server waking up), and the rest averaged under 1.5 s.
