"""End-to-end smoke test against the deployed API (docs/deployment-notes.md).

Usage: python backend/scripts/smoke_live.py https://revotask-e268.onrender.com

Creates a user smoke-<random>@example.com and a board, then deletes the board. Uses only the
standard library, so it runs without the backend virtualenv.
"""
import json
import secrets
import sys
import time
import urllib.error
import urllib.request

BASE = sys.argv[1].rstrip("/") + "/api"
results = []


def call(method, path, body=None, token=None, headers=None, expect=None, label=None):
    h = {"Content-Type": "application/json", **(headers or {})}
    if token:
        h["Authorization"] = f"Bearer {token}"
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method, headers=h)
    t0 = time.time()
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            status, raw, resp_headers = r.status, r.read(), {k.lower(): v for k, v in r.headers.items()}
    except urllib.error.HTTPError as e:
        status, raw, resp_headers = e.code, e.read(), {k.lower(): v for k, v in e.headers.items()}
    ms = int((time.time() - t0) * 1000)
    try:
        payload = json.loads(raw) if raw else None
    except ValueError:
        payload = {"_raw": raw[:120].decode("utf-8", "replace")}
    envelope = isinstance(payload, dict) and (set(payload) <= {"data"} or "error" in payload)
    ok = (expect is None or status == expect) and (method == "OPTIONS" or envelope)
    results.append(ok)
    print(f"{'PASS' if ok else 'FAIL'}  {status:>3}  {ms:>6} ms  {method:<7} {path:<44} {label or ''}")
    return status, payload, resp_headers


# warm-up: a free Render instance may be asleep
call("GET", "/health", expect=200, label="health (may include wake-up time)")
s, p, _ = call("GET", "/health", expect=200, label="health (warm)")
print("      body:", p)

email = f"smoke-{secrets.token_hex(4)}@example.com"
password = "smoke-pass-1234"
call("POST", "/auth/register", {"name": "Smoke Test", "email": email, "password": password}, expect=201, label="register")
call("POST", "/auth/register", {"name": "Smoke Test", "email": email, "password": password}, expect=409, label="register duplicate")
call("POST", "/auth/register", {"email": "bad"}, expect=400, label="register invalid")
s, p, _ = call("POST", "/auth/login", {"email": email, "password": password}, expect=200, label="login")
token = p["data"]["token"]
print(f"      token received ({len(token)} chars), expires_in={p['data']['expires_in']}")
call("POST", "/auth/login", {"email": email, "password": "wrong-password"}, expect=401, label="login wrong password")
call("GET", "/boards", expect=401, label="no token")
call("GET", "/users/me", token=token, expect=200, label="profile")

s, p, _ = call("POST", "/boards", {"name": "Smoke Board"}, token=token, expect=201, label="create board")
board = p["data"]
print(f"      key={board['key']} role={board['my_role']}")
_, todo, _ = call("POST", f"/boards/{board['id']}/columns", {"name": "To Do"}, token=token, expect=201, label="add column 1")
_, done, _ = call("POST", f"/boards/{board['id']}/columns", {"name": "Done"}, token=token, expect=201, label="add column 2")
print(f"      orders {todo['data']['order']}, {done['data']['order']}; colours {todo['data']['color']}, {done['data']['color']}")
_, card, _ = call("POST", f"/columns/{todo['data']['id']}/cards",
                  {"title": "Smoke card", "priority": "urgent", "due_date": "2026-12-08"}, token=token, expect=201, label="create card")
card = card["data"]
print(f"      code={card['code']} priority={card['priority']} due={card['due_date']}")
call("PATCH", f"/cards/{card['id']}/position", {"column_id": done["data"]["id"], "order": 1024.0}, token=token, expect=200, label="move card")
call("PATCH", f"/cards/{card['id']}/position", {"column_id": "not-a-uuid", "order": 1}, token=token, expect=400, label="move invalid")
_, b, _ = call("GET", f"/boards/{board['id']}", token=token, expect=200, label="board after move (reload)")
placed = {c["name"]: [k["code"] for k in c["cards"]] for c in b["data"]["columns"]}
print("      columns:", placed)
results.append(placed.get("Done") == [card["code"]])

call("POST", f"/cards/{card['id']}/comments", {"content": "first"}, token=token, expect=201, label="comment 201")
call("POST", f"/cards/{card['id']}/comments", {}, token=token, expect=400, label="comment 400 missing content")
call("POST", f"/cards/{card['id']}/comments", {"content": "x"}, expect=401, label="comment 401 no token")
call("POST", f"/cards/{card['id']}/time", {"minutes": 45}, token=token, expect=201, label="log time")
call("GET", "/notifications", token=token, expect=200, label="notifications")
call("GET", f"/boards/{board['id']}/analytics", token=token, expect=200, label="analytics")
s, p, _ = call("GET", "/users/me/stats", token=token, expect=200, label="stats")
print("      stats:", p["data"])
call("GET", "/activity", token=token, expect=200, label="activity")
call("GET", "/calendar?from=2026-12-01&to=2026-12-31", token=token, expect=200, label="calendar")
s, p, _ = call("GET", "/search?q=smoke", token=token, expect=200, label="search")
print(f"      search hits: {len(p['data']['boards'])} boards, {len(p['data']['cards'])} cards")
call("POST", f"/boards/{board['id']}/notes", {"title": "Smoke note"}, token=token, expect=201, label="note")
call("POST", "/companies", {"name": "Smoke Co"}, token=token, expect=201, label="company")

for origin in ("http://localhost:3000", "https://evil.example.com"):
    _, _, h = call("OPTIONS", "/boards", headers={"Origin": origin, "Access-Control-Request-Method": "POST",
                                                  "Access-Control-Request-Headers": "authorization,content-type"},
                   label=f"CORS preflight from {origin}")
    allowed = h.get("access-control-allow-origin")  # proxies may lowercase header names
    print(f"      Access-Control-Allow-Origin: {allowed}")
    results.append((allowed == origin) if "localhost" in origin else (allowed is None))

call("DELETE", f"/boards/{board['id']}", token=token, expect=200, label="clean up: delete board")
print(f"\n{sum(results)}/{len(results)} checks passed")
