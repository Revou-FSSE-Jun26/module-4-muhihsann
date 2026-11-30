"use client";

/**
 * What the shell offers every signed-in page, and what a board page tells the shell.
 * - openCreateBoard / openCreateTask: one dialog each, mounted in AppShell.
 * - activeBoard: set by the board page while it is open, so the top bar can show the board's
 *   members and make Create Task add a card to it (R32.3). Null on every other page.
 */
import { createContext, useContext } from "react";
import type { Member } from "@/types";

export interface ActiveBoard {
  id: string;
  members: Member[];
  openAddCard: () => void;
}

interface ShellActions {
  openCreateBoard: () => void;
  /** On a board page: the add-card form. Elsewhere: pick a board first. */
  openCreateTask: () => void;
  /** The Ctrl+K search palette (R30.3). */
  openSearch: () => void;
  activeBoard: ActiveBoard | null;
  setActiveBoard: (board: ActiveBoard | null) => void;
}

export const ShellContext = createContext<ShellActions | null>(null);

export function useShell(): ShellActions {
  const value = useContext(ShellContext);
  if (!value) throw new Error("useShell must be used inside <AppShell>");
  return value;
}
