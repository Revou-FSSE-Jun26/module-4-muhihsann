"use client";

/**
 * Bell in the top bar (task 25, R10.6, R10.7, FE-10, FE-13). The badge shows the unread count
 * and is hidden at 0. Clicking a notification marks it read and opens its board.
 */
import { Bell } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import IconButton from "@/components/shared/IconButton";
import MenuItem from "@/components/shared/MenuItem";
import { useDismiss } from "@/hooks/useDismiss";
import { useNotifications } from "@/hooks/useNotifications";
import { cn } from "@/lib/cn";
import { timeAgo } from "@/lib/time";
import type { Notification } from "@/types";

export default function NotificationBell() {
  const router = useRouter();
  const { items, unreadCount, markRead } = useNotifications();
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const panelId = useId();
  useDismiss(wrapper, open, () => setOpen(false));

  function onPick(notification: Notification) {
    void markRead(notification.id);
    setOpen(false);
    if (notification.board_id) router.push(`/boards/${notification.board_id}`);
  }

  return (
    <div ref={wrapper} className="relative">
      <IconButton
        label={`Notifications, ${unreadCount} unread`}
        data-testid="notification-bell"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
      >
        <Bell aria-hidden="true" size={18} strokeWidth={1.75} />
        {unreadCount > 0 && (
          <span
            data-testid="notification-badge"
            aria-hidden="true"
            className="absolute top-0.5 right-0.5 grid h-4 min-w-4 place-items-center rounded-full border-2 border-surface bg-red-500 px-1 text-[9.5px] leading-none font-extrabold text-white"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </IconButton>

      {open && (
        <div
          id={panelId}
          className="absolute right-0 z-40 mt-2 w-[min(340px,calc(100vw-24px))] rounded-2xl border border-line bg-panel p-1.5 shadow-xl animate-modal-in"
        >
          <h2 className="px-2.5 pt-1.5 pb-2 text-sm font-bold">Notifications</h2>
          {items.length === 0 ? (
            <p className="px-2.5 pb-3 text-sm text-ink-500">You&apos;re all caught up.</p>
          ) : (
            <ul className="max-h-[360px] overflow-y-auto">
              {items.map((n) => (
                <li key={n.id}>
                  <MenuItem
                    wrap
                    onClick={() => onPick(n)}
                    icon={
                      <span className={cn("mt-1 size-2 rounded-full", n.is_read ? "bg-ink-300" : "bg-brand-500")} />
                    }
                  >
                    <span className={cn("block", n.is_read ? "text-ink-500" : "font-semibold")}>{n.message}</span>
                    <span className="mt-0.5 block text-xs text-ink-400">
                      {n.is_read ? "" : "Unread · "}
                      {timeAgo(n.created_at)}
                    </span>
                  </MenuItem>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
