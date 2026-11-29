"use client";

/**
 * Notification polling (FE-10, design 6.4, R10.5–R10.7). Fetches once on mount, then every 30 s,
 * and stops when the component unmounts or the user logs out.
 */
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { apiClient } from "@/lib/apiClient";
import { isApiError } from "@/lib/errors";
import type { Notification, NotificationPage } from "@/types";

export const POLL_MS = 30_000;
const PAGE_SIZE = 10;

interface State {
  items: Notification[];
  unreadCount: number;
}

const fetchPage = () => apiClient<NotificationPage>(`/api/notifications?per_page=${PAGE_SIZE}`);
const toState = (page: NotificationPage): State => ({ items: page.items, unreadCount: page.unread_count });

export function useNotifications() {
  const { token } = useAuth();
  const { handleError } = useErrorHandler();
  const [state, setState] = useState<State>({ items: [], unreadCount: 0 });

  // A background poll stays quiet on a network blip; the next poll retries. A 401 means the
  // session ended, so it goes through the normal handler, which logs the user out.
  const onPollError = useCallback(
    (error: unknown) => {
      if (isApiError(error) && error.statusCode === 401) handleError(error);
    },
    [handleError],
  );

  useEffect(() => {
    if (!token) return;
    let active = true;
    const poll = () => {
      fetchPage()
        .then((page) => {
          if (active) setState(toState(page));
        })
        .catch(onPollError);
    };
    poll();
    const id = setInterval(poll, POLL_MS);
    return () => {
      active = false; // a reply that lands after unmount or logout is dropped
      clearInterval(id);
    };
  }, [token, onPollError]);

  /** Marks one notification read, lowering the count straight away (optimistic). */
  const markRead = useCallback(
    async (id: string) => {
      if (!state.items.some((n) => n.id === id && !n.is_read)) return;
      setState((current) => ({
        items: current.items.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
        unreadCount: Math.max(0, current.unreadCount - 1),
      }));
      try {
        await apiClient<Notification>(`/api/notifications/${id}/read`, { method: "PATCH" });
      } catch (error) {
        handleError(error);
        fetchPage().then((page) => setState(toState(page)), onPollError); // put the server's state back
      }
    },
    [state.items, handleError, onPollError],
  );

  return { items: state.items, unreadCount: state.unreadCount, markRead };
}
