/**
 * Page names for the top-bar breadcrumbs (R32.3, design 6.8). One table, so the sidebar and the
 * breadcrumbs can't disagree about what a page is called.
 */
import type { Board } from "@/types";

export interface Crumb {
  section: string;
  title: string;
}

const PAGES: Record<string, Crumb> = {
  "/": { section: "Dashboard", title: "Overview" },
  "/activity": { section: "Workspace", title: "Activity" },
  "/calendar": { section: "Workspace", title: "Calendar" },
  "/notes": { section: "Workspace", title: "Notes" },
  "/companies": { section: "Workspace", title: "Companies" },
  "/my-tasks": { section: "More", title: "My Tasks" },
  "/profile": { section: "More", title: "Profile" },
  "/help": { section: "Support", title: "Help Center" },
  "/settings": { section: "Account", title: "Settings" },
};

/** The board id in /boards/<id>, or null on any other page. */
export function boardIdFrom(pathname: string): string | null {
  const match = /^\/boards\/([^/]+)/.exec(pathname);
  return match ? decodeURIComponent(match[1]) : null;
}

export function crumbFor(pathname: string, boards: readonly Pick<Board, "id" | "name">[]): Crumb {
  const boardId = boardIdFrom(pathname);
  if (boardId) {
    return { section: "Task", title: boards.find((b) => b.id === boardId)?.name ?? "Board" };
  }
  return PAGES[pathname] ?? { section: "RevoTask", title: "Page" };
}

/** True when `href` is the current page, or a section the current page sits under. */
export function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
