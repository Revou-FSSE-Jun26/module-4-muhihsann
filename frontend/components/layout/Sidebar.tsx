"use client";

/**
 * Main navigation (task 49, R32.1, R32.2, design 6.8). From 860 px it sits beside the page and
 * stays in view while the page scrolls; below that it is a drawer opened from the top bar.
 */
import {
  Activity,
  CalendarDays,
  ChevronDown,
  ChevronsUpDown,
  CircleQuestionMark,
  ClipboardList,
  Building,
  Ellipsis,
  LayoutDashboard,
  LayoutGrid,
  ListChecks,
  LogOut,
  NotebookPen,
  Plus,
  Settings,
  User,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import IconButton from "@/components/shared/IconButton";
import IconTile from "@/components/shared/IconTile";
import MenuItem from "@/components/shared/MenuItem";
import { useAuth } from "@/context/AuthContext";
import { useShell } from "@/context/ShellContext";
import { useDismiss } from "@/hooks/useDismiss";
import { activitySummary } from "@/lib/activity";
import { cn } from "@/lib/cn";
import { readLastBoard, subscribeLastBoard, taskHref } from "@/lib/lastBoard";
import { isActive } from "@/lib/navigation";
import type { Activity as ActivityItem, Board } from "@/types";

export const SIDEBAR_ID = "app-sidebar";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? "?").slice(0, 2);
  return letters.toUpperCase();
}

function NavLink({
  href,
  icon: Icon,
  active,
  onNavigate,
  children,
}: {
  href: string;
  icon: LucideIcon;
  active: boolean;
  onNavigate: () => void;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-2.5 rounded-[11px] px-3 py-2 text-[13.5px] transition-colors duration-150",
        active ? "bg-brand-gradient font-semibold text-white shadow-md shadow-brand-600/30" : "text-ink-700 hover:bg-surface",
      )}
    >
      <Icon aria-hidden="true" size={16} strokeWidth={1.75} />
      {children}
    </Link>
  );
}

/** A titled list that the user can fold away (Recent Activities, Group Collections). */
function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  const listId = useId();
  return (
    <section>
      <div className="flex items-center gap-1">
      <h2 className="min-w-0 flex-1">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((v) => !v)}
          className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-bold text-ink-900 hover:bg-surface"
        >
          <ChevronDown
            aria-hidden="true"
            size={14}
            strokeWidth={1.75}
            className={cn("transition-transform duration-200", !open && "-rotate-90")}
          />
          {title}
        </button>
      </h2>
      {action}
      </div>
      <div id={listId} hidden={!open} className="mt-1 pl-4">
        {children}
      </div>
    </section>
  );
}

/** A button that opens a small menu above or below it. */
function MenuButton({
  placement,
  trigger,
  className,
  children,
}: {
  placement: "below" | "above";
  trigger: ReactNode;
  className: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const menuId = useId();
  useDismiss(wrapper, open, () => setOpen(false));
  return (
    <div ref={wrapper} className="relative">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
        className={className}
      >
        {trigger}
      </button>
      {open && (
        <div
          id={menuId}
          className={cn(
            "absolute inset-x-0 z-40 min-w-48 rounded-2xl border border-line bg-panel p-1.5 shadow-xl animate-modal-in",
            placement === "above" ? "bottom-[calc(100%+8px)]" : "top-[calc(100%+6px)]",
          )}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export default function Sidebar({
  boards,
  recent,
  open,
  onNavigate,
}: {
  boards: Board[];
  recent: ActivityItem[];
  /** Drawer state below 860 px. Ignored from 860 px up. */
  open: boolean;
  /** Called on every link click, so the drawer closes after navigating. */
  onNavigate: () => void;
}) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { openCreateBoard } = useShell();
  const [moreOpen, setMoreOpen] = useState(() => isActive(pathname, "/my-tasks") || isActive(pathname, "/profile"));
  const moreId = useId();
  const lastBoard = useSyncExternalStore(subscribeLastBoard, readLastBoard, () => null);
  const boardIds = boards.map((b) => b.id);
  const task = taskHref(lastBoard, boardIds);

  const link = (href: string, icon: LucideIcon, label: string, active = isActive(pathname, href)) => (
    <NavLink href={href} icon={icon} active={active} onNavigate={onNavigate}>
      {label}
    </NavLink>
  );

  return (
    <aside
      id={SIDEBAR_ID}
      aria-label="Main navigation"
      className={cn(
        // Phone: an off-canvas drawer. `invisible` takes it out of the Tab order while closed.
        "fixed inset-y-0 left-0 z-50 flex w-[272px] flex-col gap-3.5 overflow-y-auto border-r border-line bg-panel px-3 py-4 shadow-2xl",
        "transition-[transform,visibility] duration-300 ease-out-soft",
        open ? "visible translate-x-0" : "invisible -translate-x-full",
        // From 860 px: always shown, sticky beside the page (R32.4).
        "shell:visible shell:sticky shell:top-0 shell:z-auto shell:h-dvh shell:w-auto shell:translate-x-0 shell:shadow-none shell:transition-none",
      )}
    >
      <MenuButton
        placement="below"
        className="flex w-full items-center gap-2.5 rounded-xl p-1 text-left hover:bg-surface"
        trigger={
          <>
            <IconTile size="sm">
              <LayoutGrid size={16} strokeWidth={1.75} />
            </IconTile>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">RevoTask</span>
              <span className="block truncate text-[11px] text-ink-400">{user?.email}</span>
            </span>
            <ChevronsUpDown aria-hidden="true" size={14} strokeWidth={1.75} className="text-ink-400" />
          </>
        }
      >
        {(close) => (
          <>
            <p className="px-2.5 pt-1 pb-1.5 text-[11px] font-semibold tracking-wide text-ink-400 uppercase">
              Switch board
            </p>
            {boards.length === 0 && <p className="px-2.5 pb-2 text-sm text-ink-500">No boards yet.</p>}
            {boards.map((b) => (
              <MenuItem
                key={b.id}
                href={`/boards/${b.id}`}
                onClick={() => {
                  close();
                  onNavigate();
                }}
              >
                {b.name}
              </MenuItem>
            ))}
            <div className="my-1 border-t border-line" />
            <MenuItem tone="danger" icon={<LogOut size={14} strokeWidth={1.75} />} onClick={logout}>
              Log out
            </MenuItem>
          </>
        )}
      </MenuButton>

      <nav aria-label="Pages" className="flex flex-col gap-0.5">
        {link("/", LayoutDashboard, "Overview")}
        {link("/activity", Activity, "Activity")}
        {link(task, ClipboardList, "Task", pathname.startsWith("/boards/"))}
        {link("/calendar", CalendarDays, "Calendar")}
        {link("/notes", NotebookPen, "Notes")}
        {link("/companies", Building, "Companies")}
        <button
          type="button"
          aria-expanded={moreOpen}
          aria-controls={moreId}
          onClick={() => setMoreOpen((v) => !v)}
          className="flex items-center gap-2.5 rounded-[11px] px-3 py-2 text-left text-[13.5px] text-ink-700 hover:bg-surface"
        >
          <Ellipsis aria-hidden="true" size={16} strokeWidth={1.75} />
          <span className="flex-1">More</span>
          <ChevronDown
            aria-hidden="true"
            size={14}
            strokeWidth={1.75}
            className={cn("transition-transform duration-200", !moreOpen && "-rotate-90")}
          />
        </button>
        <div id={moreId} hidden={!moreOpen} className="flex flex-col gap-0.5 pl-4">
          {link("/my-tasks", ListChecks, "My Tasks")}
          {link("/profile", User, "Profile")}
        </div>
      </nav>

      <Section title="Recent Activities">
        {recent.length === 0 ? (
          <p className="px-2 py-1 text-xs text-ink-400">No activity yet.</p>
        ) : (
          <ul className="flex flex-col gap-px">
            {recent.map((a) => (
              <li key={a.id}>
                <Link
                  href={`/boards/${a.board.id}`}
                  onClick={onNavigate}
                  className="flex items-center gap-2 rounded-[9px] px-2 py-1.5 text-xs text-ink-700 hover:bg-surface"
                >
                  <span className="min-w-0 flex-1 truncate">{a.board.name}</span>
                  <span className="max-w-[88px] shrink-0 truncate text-[11px] text-ink-400">{activitySummary(a)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section
        title="Group Collections"
        action={
          <IconButton label="New board" size="sm" onClick={openCreateBoard}>
            <Plus aria-hidden="true" size={14} strokeWidth={1.75} />
          </IconButton>
        }
      >
        {boards.length === 0 ? (
          <p className="px-2 py-1 text-xs text-ink-400">No boards yet.</p>
        ) : (
          <ul className="flex flex-col gap-px">
            {boards.map((b) => {
              const active = isActive(pathname, `/boards/${b.id}`);
              return (
                <li key={b.id}>
                  <Link
                    href={`/boards/${b.id}`}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-2 rounded-[9px] px-2 py-1.5 text-xs",
                      active ? "bg-brand-50 font-semibold text-brand-700" : "text-ink-700 hover:bg-surface",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="grid h-[18px] min-w-[18px] place-items-center rounded-md bg-ink-900 px-1 text-[8.5px] font-bold text-white"
                    >
                      {b.key.slice(0, 3)}
                    </span>
                    <span className="min-w-0 truncate">{b.name}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <div className="mt-auto flex flex-col gap-0.5">
        {link("/help", CircleQuestionMark, "Help Center")}
        {link("/settings", Settings, "Settings")}

        <MenuButton
          placement="above"
          className="mt-2 flex w-full items-center gap-2.5 rounded-[14px] border border-line bg-panel p-2 text-left hover:bg-surface"
          trigger={
            <>
              <span
                aria-hidden="true"
                className="grid size-8 shrink-0 place-items-center rounded-full bg-ink-900 text-[11px] font-bold text-white"
              >
                {user ? initials(user.name) : "?"}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] font-semibold">{user?.name}</span>
                <span className="block truncate text-[11px] text-ink-400">{user?.email}</span>
              </span>
              <ChevronDown aria-hidden="true" size={16} strokeWidth={1.75} className="text-ink-400" />
            </>
          }
        >
          {(close) => {
            const go = () => {
              close();
              onNavigate();
            };
            return (
              <>
                <MenuItem href="/profile" onClick={go} icon={<User size={14} strokeWidth={1.75} />}>
                  Profile
                </MenuItem>
                <MenuItem href="/settings" onClick={go} icon={<Settings size={14} strokeWidth={1.75} />}>
                  Settings
                </MenuItem>
                <MenuItem tone="danger" icon={<LogOut size={14} strokeWidth={1.75} />} onClick={logout}>
                  Log out
                </MenuItem>
              </>
            );
          }}
        </MenuButton>
      </div>
    </aside>
  );
}
