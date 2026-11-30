/**
 * Test data through the real API (design 7): each spec makes its own users and boards, so runs
 * don't depend on each other or on the demo workspace.
 */
import type { BrowserContext, Locator } from "@playwright/test";

export function apiBase(): string {
  return (process.env.E2E_API_URL ?? "https://revotask-e268.onrender.com").replace(/\/+$/, "");
}

export interface TestUser {
  id: string;
  name: string;
  email: string;
  password: string;
  token: string;
  user: { id: string; name: string; email: string; created_at: string };
}

async function call<T>(method: string, path: string, body?: unknown, token?: string): Promise<T> {
  const res = await fetch(`${apiBase()}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(60_000),
  });
  const json = (await res.json().catch(() => ({}))) as { data?: T; error?: string };
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${json.error ?? ""}`);
  return json.data as T;
}

let counter = 0;

/** A new account, logged in. Emails are unique per run and clearly marked as test accounts. */
export async function createUser(name: string): Promise<TestUser> {
  counter += 1;
  const email = `e2e.${Date.now()}.${counter}@example.com`;
  const password = "e2e-password-123";
  await call("POST", "/api/auth/register", { name, email, password });
  const login = await call<{ token: string; user: TestUser["user"] }>("POST", "/api/auth/login", { email, password });
  return { id: login.user.id, name, email, password, token: login.token, user: login.user };
}

/** Signs the browser in by setting the session cookies, like a returning user (design 6.2). */
export async function signIn(context: BrowserContext, user: TestUser, baseURL: string): Promise<void> {
  const url = new URL(baseURL);
  await context.addCookies([
    { name: "revotask_token", value: user.token, domain: url.hostname, path: "/", secure: url.protocol === "https:", sameSite: "Lax" },
    {
      name: "revotask_user",
      value: encodeURIComponent(JSON.stringify(user.user)),
      domain: url.hostname,
      path: "/",
      secure: url.protocol === "https:",
      sameSite: "Lax",
    },
  ]);
}

export const api = {
  createBoard: (u: TestUser, name: string) => call<{ id: string; name: string }>("POST", "/api/boards", { name }, u.token),
  deleteBoard: (u: TestUser, id: string) => call("DELETE", `/api/boards/${id}`, undefined, u.token),
  createColumn: (u: TestUser, boardId: string, name: string) =>
    call<{ id: string; name: string }>("POST", `/api/boards/${boardId}/columns`, { name }, u.token),
  createCard: (u: TestUser, columnId: string, title: string) =>
    call<{ id: string; code: string }>("POST", `/api/columns/${columnId}/cards`, { title }, u.token),
  addMember: (u: TestUser, boardId: string, email: string) =>
    call("POST", `/api/boards/${boardId}/members`, { email }, u.token),
  boardDetail: (u: TestUser, id: string) =>
    call<{ columns: Array<{ id: string; name: string; cards: Array<{ id: string; title: string }> }> }>(
      "GET",
      `/api/boards/${id}`,
      undefined,
      u.token,
    ),
  myBoards: (u: TestUser) => call<Array<{ id: string; name: string }>>("GET", "/api/boards", undefined, u.token),
};

/**
 * Waits until React has hydrated the element. Text typed into a server-rendered input before
 * hydration never reaches React state, and WebKit hydrates late enough for that to happen.
 * React marks every hydrated node with a `__reactFiber$...` key, so this waits on that.
 */
export async function waitForHydration(locator: Locator): Promise<void> {
  await locator.first().waitFor();
  await locator
    .first()
    .page()
    .waitForFunction(
      (el) => el !== null && Object.keys(el).some((key) => key.startsWith("__reactFiber$")),
      await locator.first().elementHandle(),
    );
}
