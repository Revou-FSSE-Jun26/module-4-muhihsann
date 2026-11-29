import type { Metadata } from "next";
import BoardGrid from "@/components/boards/BoardGrid";
import StatCards from "@/components/dashboard/StatCards";
import { getServerSession, serverApi } from "@/lib/serverAuth";
import type { Board, Stats } from "@/types";

export const metadata: Metadata = { title: "Overview" };

/**
 * Dashboard (task 22, R4.2, R4.7, R22.3). A Server Component (FE-02): stats and boards are
 * fetched on the server in parallel. /api/boards is shared with the shell layout through
 * serverApi's per-request cache, so it is requested once.
 */
export default async function DashboardPage() {
  const [session, stats, boards] = await Promise.all([
    getServerSession(),
    serverApi<Stats>("/api/users/me/stats"),
    serverApi<Board[]>("/api/boards"),
  ]);
  const firstName = session.user?.name.split(/\s+/)[0];

  return (
    <div className="p-3 shell:p-4">
      <div className="rounded-2xl bg-panel p-4 sm:rounded-[20px] sm:p-6 animate-fade-in">
        <h1 className="text-[22px] font-bold tracking-tight sm:text-[28px]">
          Welcome back{firstName ? `, ${firstName}` : ""}!
        </h1>
        <p className="mt-1 text-[13px] text-ink-500">
          Manage your tasks efficiently. Follow progress closely. Stay updated on every status.
        </p>

        <div className="mt-5">
          <StatCards stats={stats} />
        </div>

        <section id="boards" aria-labelledby="boards-heading" className="mt-8 scroll-mt-20">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 id="boards-heading" className="text-[17px] font-bold tracking-tight">
              Your boards
            </h2>
            <span className="text-xs text-ink-500">
              {boards.length} {boards.length === 1 ? "board" : "boards"}
            </span>
          </div>
          <BoardGrid boards={boards} />
        </section>
      </div>
    </div>
  );
}
