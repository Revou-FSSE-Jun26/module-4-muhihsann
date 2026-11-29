"use client";

/**
 * Actions the shell offers to every signed-in page. One create-board dialog is mounted in
 * AppShell, and both the sidebar's New board button and the Dashboard's New board tile open it.
 */
import { createContext, useContext } from "react";

interface ShellActions {
  openCreateBoard: () => void;
}

export const ShellContext = createContext<ShellActions | null>(null);

export function useShell(): ShellActions {
  const value = useContext(ShellContext);
  if (!value) throw new Error("useShell must be used inside <AppShell>");
  return value;
}
