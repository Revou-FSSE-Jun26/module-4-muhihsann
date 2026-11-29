"use client";

/**
 * Top bar (task 49, R32.3, design 6.8): the menu button (below 860 px), breadcrumbs, the
 * notification bell, and Help. Log out lives in the sidebar's account and workspace menus.
 */
import { Headset, Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import NotificationBell from "@/components/layout/NotificationBell";
import { SIDEBAR_ID } from "@/components/layout/Sidebar";
import IconButton, { iconButtonClasses } from "@/components/shared/IconButton";
import { crumbFor } from "@/lib/navigation";
import type { Board } from "@/types";

export default function Header({
  boards,
  drawerOpen,
  onOpenDrawer,
}: {
  boards: Board[];
  drawerOpen: boolean;
  onOpenDrawer: () => void;
}) {
  const pathname = usePathname();
  const crumb = crumbFor(pathname, boards);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2.5 border-b border-line bg-surface/90 px-3 backdrop-blur shell:px-5">
      <IconButton
        label="Open menu"
        variant="boxed"
        aria-expanded={drawerOpen}
        aria-controls={SIDEBAR_ID}
        onClick={onOpenDrawer}
        className="shell:hidden"
      >
        <Menu aria-hidden="true" size={18} strokeWidth={1.75} />
      </IconButton>

      <nav aria-label="Breadcrumb" className="min-w-0">
        <ol className="flex min-w-0 items-center gap-1.5 text-[13px] text-ink-500">
          <li className="hidden sm:block">{crumb.section}</li>
          <li aria-hidden="true" className="hidden sm:block">
            /
          </li>
          <li aria-current="page" className="min-w-0 truncate font-semibold text-ink-900">
            {crumb.title}
          </li>
        </ol>
      </nav>

      <div className="ml-auto flex items-center gap-1.5">
        <NotificationBell />
        {/* Hidden on phones by a wrapper: a display class on the link would fight inline-grid. */}
        <span className="hidden sm:contents">
          <Link href="/help" aria-label="Help and support" className={iconButtonClasses()}>
            <Headset aria-hidden="true" size={18} strokeWidth={1.75} />
          </Link>
        </span>
      </div>
    </header>
  );
}
