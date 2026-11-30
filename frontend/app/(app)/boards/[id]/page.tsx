import type { Metadata } from "next";
import { notFound } from "next/navigation";
import KanbanBoard from "@/components/boards/KanbanBoard";
import StatCards from "@/components/dashboard/StatCards";
import BaseBadge from "@/components/shared/BaseBadge";
import { isApiError } from "@/lib/errors";
import { roleLabel } from "@/lib/permissions";
import { serverApi } from "@/lib/serverAuth";
import type { BoardDetail, Member, Stats } from "@/types";

/** A board the user can't see (403) is treated like one that doesn't exist (404). */
async function loadBoard(id: string): Promise<BoardDetail> {
  try {
    return await serverApi<BoardDetail>(`/api/boards/${encodeURIComponent(id)}`);
  } catch (error) {
    if (isApiError(error) && (error.statusCode === 404 || error.statusCode === 403)) notFound();
    throw error;
  }
}

export async function generateMetadata({ params }: PageProps<"/boards/[id]">): Promise<Metadata> {
  const { id } = await params;
  const board = await loadBoard(id); // same request as the page, thanks to serverApi's cache
  return { title: board.name };
}

/**
 * Board Detail (task 23.1, R5.2, R8.6, R22.3). A Server Component (FE-02): the board, its
 * members, and the stat cards are fetched on the server in parallel, then handed to the
 * client board. A reload always shows the saved positions.
 */
export default async function BoardPage({ params, searchParams }: PageProps<"/boards/[id]">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const [board, members, stats] = await Promise.all([
    loadBoard(id),
    serverApi<Member[]>(`/api/boards/${encodeURIComponent(id)}/members`),
    serverApi<Stats>("/api/users/me/stats"),
  ]);
  const cardCount = board.columns.reduce((n, c) => n + c.cards.length, 0);

  return (
    <div className="p-3 shell:p-4">
      <div className="rounded-2xl bg-panel p-4 sm:rounded-[20px] sm:p-6 animate-fade-in">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            aria-hidden="true"
            className="grid h-7 min-w-7 place-items-center rounded-lg bg-ink-900 px-1.5 text-[11px] font-extrabold text-white"
          >
            {board.key}
          </span>
          <h1 className="text-[22px] font-bold tracking-tight sm:text-[28px]">{board.name}</h1>
          <BaseBadge color={board.my_role === "admin" ? "brand" : "gray"}>{roleLabel[board.my_role]}</BaseBadge>
        </div>
        <p className="mt-1 text-[13px] text-ink-500">
          {board.columns.length} {board.columns.length === 1 ? "column" : "columns"} · {cardCount}{" "}
          {cardCount === 1 ? "card" : "cards"} · {members.length} {members.length === 1 ? "member" : "members"}
        </p>

        <div className="mt-5">
          <StatCards stats={stats} />
        </div>

        <div className="mt-7">
          <KanbanBoard board={board} members={members} openAddCardOnLoad={query.new === "card"} />
        </div>
      </div>
    </div>
  );
}
