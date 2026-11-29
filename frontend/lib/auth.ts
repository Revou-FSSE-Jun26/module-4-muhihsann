/**
 * Session cookies, readable in the browser and on the server (design 6.2, FE-08).
 * - revotask_token: the JWT. proxy.ts and Server Components read it; apiClient sends it.
 * - revotask_user: { id, name, email, created_at }, so the server can render the user's name
 *   on the first paint instead of filling it in after hydration.
 * Both expire when the token does. Nothing here imports server-only modules, so Client
 * Components can use it. Server helpers live in lib/serverAuth.ts.
 */
import type { User } from "@/types";

export const TOKEN_COOKIE = "revotask_token";
export const USER_COOKIE = "revotask_user";

/** The token's `exp` claim in seconds since the epoch, or null if it can't be read. */
export function tokenExpiry(token: string): number | null {
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    const base64 = part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=");
    const payload: unknown = JSON.parse(atob(base64));
    if (typeof payload === "object" && payload !== null && "exp" in payload && typeof payload.exp === "number") {
      return payload.exp;
    }
    return null;
  } catch {
    return null;
  }
}

/** True when the token can't be read or its expiry has passed. */
export function isTokenExpired(token: string, nowMs: number = Date.now()): boolean {
  const exp = tokenExpiry(token);
  return exp === null || exp * 1000 <= nowMs;
}

function isUser(value: unknown): value is User {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.id === "string" && typeof v.name === "string" && typeof v.email === "string";
}

/** Parse the user cookie. Accepts the raw or the URL-encoded form, since readers differ. */
export function parseUserCookie(value: string | null | undefined): User | null {
  if (!value) return null;
  for (const candidate of [value, safeDecode(value)]) {
    try {
      const parsed: unknown = JSON.parse(candidate);
      if (isUser(parsed)) return parsed;
    } catch {
      // try the next form
    }
  }
  return null;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

// --- browser only -----------------------------------------------------------------

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${name}=`;
  for (const part of document.cookie.split(";")) {
    const item = part.trim();
    if (item.startsWith(prefix)) return safeDecode(item.slice(prefix.length));
  }
  return null;
}

function writeCookie(name: string, value: string, maxAgeSeconds: number): void {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}; SameSite=Lax${secure}`;
}

/** The session token from the cookie, or null when there is none or it has expired. */
export function readTokenFromDocument(): string | null {
  const token = readCookie(TOKEN_COOKIE);
  return token && !isTokenExpired(token) ? token : null;
}

export function writeSession(token: string, user: User, expiresInSeconds: number): void {
  writeCookie(TOKEN_COOKIE, token, expiresInSeconds);
  writeCookie(USER_COOKIE, JSON.stringify(user), expiresInSeconds);
}

/** Replace the stored user (after a profile update), keeping the token's expiry. */
export function writeUserCookie(user: User, token: string): void {
  const exp = tokenExpiry(token);
  if (exp === null) return;
  writeCookie(USER_COOKIE, JSON.stringify(user), exp - Date.now() / 1000);
}

export function clearSession(): void {
  writeCookie(TOKEN_COOKIE, "", 0);
  writeCookie(USER_COOKIE, "", 0);
}
