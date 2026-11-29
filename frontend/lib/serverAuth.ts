/**
 * Session helpers for Server Components and route handlers (design 6.2, FE-02, FE-08).
 * Kept apart from lib/auth.ts because next/headers can't be imported by Client Components.
 */
import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { apiClient } from "@/lib/apiClient";
import { isTokenExpired, parseUserCookie, TOKEN_COOKIE, USER_COOKIE } from "@/lib/auth";
import { isApiError } from "@/lib/errors";
import type { User } from "@/types";

export interface Session {
  token: string | null;
  user: User | null;
}

/** The current session from the cookies. An expired or unreadable token counts as no session. */
export async function getServerSession(): Promise<Session> {
  const jar = await cookies();
  const token = jar.get(TOKEN_COOKIE)?.value ?? null;
  if (!token || isTokenExpired(token)) return { token: null, user: null };
  return { token, user: parseUserCookie(jar.get(USER_COOKIE)?.value) };
}

export async function getServerToken(): Promise<string | null> {
  return (await getServerSession()).token;
}

/**
 * GET from the API inside a Server Component, as the signed-in user.
 * No session: go to /login. The API rejects the token (401, for example after the secret
 * key changed): go to /logout, which deletes the cookies first. Redirecting straight to
 * /login would loop, because /login sends anyone with a cookie back to / (CHANGELOG C-26).
 *
 * Wrapped in React's cache(): within one page render, the same path is fetched once, so the
 * shell layout and a page that both need /api/boards share one request (design 6.3).
 */
const cachedGet = cache(async (path: string): Promise<unknown> => {
  const token = await getServerToken();
  if (!token) redirect("/login");
  try {
    return await apiClient<unknown>(path, { token });
  } catch (error) {
    if (isApiError(error) && error.statusCode === 401) redirect("/logout");
    throw error;
  }
});

export async function serverApi<T>(path: string): Promise<T> {
  return (await cachedGet(path)) as T;
}
