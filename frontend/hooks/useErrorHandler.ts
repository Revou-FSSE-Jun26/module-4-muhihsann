"use client";

/**
 * Turns any thrown error into one toast (FE-04, design 6.4, R17.3).
 * A 401 while signed in means the session ended, so it also signs the user out (R3.3).
 * A 401 while signed out (a wrong password on /login) keeps the server's own message (R2.4).
 * The wording of each message is fixed in design 6.4.
 */
import { useCallback } from "react";

import { useAuth } from "@/context/AuthContext";
import { isApiError } from "@/lib/errors";
import { showError } from "@/lib/toast";

export const MESSAGES = {
  network: "Can't reach the server.",
  sessionExpired: "Your session expired. Please log in again.",
  forbidden: "You don't have permission to do that.",
  notFound: "Not found.",
  server: "Something went wrong. Please try again.",
} as const;

export function messageFor(error: unknown, signedIn: boolean): string {
  if (!isApiError(error)) return MESSAGES.server;
  const status = error.statusCode;
  if (status === 0) return MESSAGES.network;
  if (status === 401) return signedIn ? MESSAGES.sessionExpired : error.message;
  if (status === 403) return MESSAGES.forbidden;
  if (status === 404) return MESSAGES.notFound;
  if (status >= 500) return MESSAGES.server;
  return error.message; // 400, 409, and anything else the server explained itself
}

export function useErrorHandler() {
  const { isAuthenticated, logout } = useAuth();

  /**
   * Shows the toast and returns the message. A form that shows the message on the page passes
   * `{ toast: false }`, so the user doesn't read the same error twice.
   */
  const handleError = useCallback(
    (error: unknown, options: { toast?: boolean } = {}): string => {
      const message = messageFor(error, isAuthenticated);
      if (options.toast !== false) showError(message);
      if (isApiError(error) && error.statusCode === 401 && isAuthenticated) logout();
      return message;
    },
    [isAuthenticated, logout],
  );

  return { handleError };
}
