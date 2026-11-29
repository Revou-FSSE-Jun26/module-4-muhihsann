/**
 * Typed API error (FE-03). apiClient throws it for every non-2xx response, built from the
 * backend's { "error": "...", "details": {...} } envelope (BE-03).
 */

/** Marshmallow field errors, e.g. { email: ["Not a valid email address."] }. */
export type FieldErrors = Record<string, unknown>;

export class ApiError extends Error {
  readonly statusCode: number;
  readonly details?: FieldErrors;

  /** statusCode 0 means the request never got a response (network down, server asleep, CORS). */
  constructor(statusCode: number, message: string, details?: FieldErrors) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/** First message for one field in an ApiError's details, if there is one. */
export function fieldError(error: unknown, field: string): string | undefined {
  if (!isApiError(error) || !error.details) return undefined;
  const value = error.details[field];
  if (typeof value === "string") return value;
  if (Array.isArray(value) && typeof value[0] === "string") return value[0];
  return undefined;
}
