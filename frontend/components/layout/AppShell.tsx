"use client";

/**
 * Full-window frame for every signed-in page (task 49, R32.2, R32.4): the sidebar, the top bar,
 * and the page. Owns the drawer state used below 860 px, the one create-board form that the
 * sidebar and the Dashboard both open, and Create Task (ShellContext).
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import BoardPicker from "@/components/boards/BoardPicker";
import CreateBoardForm from "@/components/boards/CreateBoardForm";
import Header from "@/components/layout/Header";
import SearchPalette from "@/components/layout/SearchPalette";
import Sidebar from "@/components/layout/Sidebar";
import { ShellContext, type ActiveBoard } from "@/context/ShellContext";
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
  const [creatingBoard, setCreatingBoard] = useState(false);
  const [pickingBoard, setPickingBoard] = useState(false);
  const [activeBoard, setActiveBoard] = useState<ActiveBoard | null>(null);
  const [searching, setSearching] = useState(false);

  // Ctrl+K, or ⌘K on a Mac, opens search from anywhere (R30.3).
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setDrawerOpen(false);
        setSearching(true);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setDrawerOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  const actions = useMemo(
    () => ({
      openCreateBoard: () => {
        setDrawerOpen(false);
        setPickingBoard(false);
        setCreatingBoard(true);
      },
      // On a board page Create Task adds a card to it; elsewhere it asks which board first.
      openCreateTask: () => (activeBoard ? activeBoard.openAddCard() : setPickingBoard(true)),
      openSearch: () => {
        setDrawerOpen(false);
        setSearching(true);
      },
      activeBoard,
      setActiveBoard,
    }),
    [activeBoard],
  );

  return (
    <ShellContext.Provider value={actions}>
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
      <CreateBoardForm open={creatingBoard} onClose={() => setCreatingBoard(false)} />
      <SearchPalette open={searching} onClose={() => setSearching(false)} />
      <BoardPicker
        open={pickingBoard}
        boards={boards}
        onClose={() => setPickingBoard(false)}
        onNewBoard={actions.openCreateBoard}
      />
    </ShellContext.Provider>
  );
}
