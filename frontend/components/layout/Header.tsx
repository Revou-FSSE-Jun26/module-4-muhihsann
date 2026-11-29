"use client";

/**
 * Top bar for signed-in pages (task 17, R3.2). For now: the logo, who is signed in, and Logout.
 * The app shell (design 6.8) adds breadcrumbs, the notification bell, and Create Task here.
 */
import { LayoutGrid, LogOut } from "lucide-react";
import BaseButton from "@/components/shared/BaseButton";
import IconTile from "@/components/shared/IconTile";
import { useAuth } from "@/context/AuthContext";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? "?").slice(0, 2);
  return letters.toUpperCase();
}

export default function Header() {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-panel/90 px-4 backdrop-blur sm:px-6">
      <div className="flex items-center gap-2.5">
        <IconTile size="sm">
          <LayoutGrid size={16} strokeWidth={1.75} />
        </IconTile>
        <span className="text-base font-bold tracking-tight">RevoTask</span>
      </div>

      <div className="ml-auto flex min-w-0 items-center gap-3">
        {user && (
          <div className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden="true"
              className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-100 text-xs font-bold text-brand-700"
            >
              {initials(user.name)}
            </span>
            <span className="hidden min-w-0 truncate text-sm font-semibold text-ink-700 sm:block">{user.name}</span>
          </div>
        )}
        <BaseButton variant="secondary" size="sm" onClick={logout}>
          <LogOut aria-hidden="true" size={14} strokeWidth={1.75} />
          Log out
        </BaseButton>
      </div>
    </header>
  );
}
