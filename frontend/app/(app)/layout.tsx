import type { ReactNode } from "react";
import AppShell from "@/components/layout/AppShell";
import { serverApi } from "@/lib/serverAuth";
import type { Activity, Board, Page } from "@/types";

/**
 * Layout for every signed-in page (design 6.8). `(app)` is a route group: it adds this shell
 * without changing any URL, and keeps /login and /register outside it. The sidebar's boards and
 * Recent Activities are fetched here on the server, in parallel (FE-02).
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const [boards, recent] = await Promise.all([
    serverApi<Board[]>("/api/boards"),
    serverApi<Page<Activity>>("/api/activity?per_page=3"),
  ]);

  return (
    <AppShell boards={boards} recent={recent.items}>
      {children}
    </AppShell>
  );
}
