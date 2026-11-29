/**
 * The one way the app talks to the Flask API (FE-03, design 6.3).
 * - Base URL: API_BASE_URL on the server, NEXT_PUBLIC_API_BASE_URL in the browser.
 * - Token: opts.token if given; otherwise, in the browser, the session cookie.
 * - Returns the `data` field of the { data } envelope; throws ApiError for anything else.
 */
import { readTokenFromDocument } from "@/lib/auth";
import { ApiError, type FieldErrors } from "@/lib/errors";

export type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

export interface ApiOptions {
  method?: HttpMethod;
  body?: unknown;
  /** Server Components pass the token explicitly. null means "send no token". */
  token?: string | null;
  signal?: AbortSignal;
}

function baseUrl(): string {
  const onServer = typeof window === "undefined";
  // Written out in full so Next.js can inline NEXT_PUBLIC_API_BASE_URL into the browser bundle.
  const url = onServer ? process.env.API_BASE_URL : process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!url) {
    throw new ApiError(0, onServer ? "API_BASE_URL is not set" : "NEXT_PUBLIC_API_BASE_URL is not set");
  }
  return url.replace(/\/+$/, "");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseJson(text: string): unknown {
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export async function apiClient<T>(path: string, opts: ApiOptions = {}): Promise<T> {
  const onServer = typeof window === "undefined";
  const token = opts.token !== undefined ? opts.token : onServer ? null : readTokenFromDocument();

  const headers: Record<string, string> = { Accept: "application/json" };
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`${baseUrl()}${path}`, {
      method: opts.method ?? "GET",
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: opts.signal,
      // Never serve a board from a cache (design 6.3).
      ...(onServer ? { cache: "no-store" as const } : {}),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    if (error instanceof ApiError) throw error;
    throw new ApiError(0, "Network error");
  }

  const json = parseJson(await response.text());

  if (!response.ok) {
    const message =
      isRecord(json) && typeof json.error === "string" ? json.error : `Request failed (${response.status})`;
    const details = isRecord(json) && isRecord(json.details) ? (json.details as FieldErrors) : undefined;
    throw new ApiError(response.status, message, details);
  }

  if (isRecord(json) && "data" in json) return json.data as T;
  throw new ApiError(response.status, "The server sent an unexpected response");
}
