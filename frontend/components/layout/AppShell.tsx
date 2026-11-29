"use client";

/**
 * Full-window frame for every signed-in page (task 49, R32.2, R32.4): the sidebar, the top bar,
 * and the page. Owns the drawer state used below 860 px.
 */
import { useEffect, useState, type ReactNode } from "react";
import Header from "@/components/layout/Header";
import Sidebar from "@/components/layout/Sidebar";
import type { Activity, Board } from "@/types";

export default function AppShell({
  boards,
  recent,
  children,
}: {
  boards: Board[];
  recent: Activity[];
  children: ReactNode;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setDrawerOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  return (
    <div className="min-h-dvh bg-surface shell:grid shell:grid-cols-[236px_minmax(0,1fr)]">
      <Sidebar boards={boards} recent={recent} open={drawerOpen} onNavigate={() => setDrawerOpen(false)} />
      {drawerOpen && (
        <div
          aria-hidden="true"
          onClick={() => setDrawerOpen(false)}
          className="fixed inset-0 z-40 bg-ink-900/35 animate-fade-in shell:hidden"
        />
      )}
      <div className="flex min-w-0 flex-col">
        <Header boards={boards} drawerOpen={drawerOpen} onOpenDrawer={() => setDrawerOpen(true)} />
        <main id="main" className="min-w-0 flex-1">
          {children}
        </main>
      </div>
    </div>
  );
}
