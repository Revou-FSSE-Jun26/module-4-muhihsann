"use client";

/**
 * The user's boards on the Dashboard (task 22, R4.2, R4.7). Each tile opens the board; the last
 * tile opens the shared create-board form (ShellContext).
 */
import { Plus, Users } from "lucide-react";
import Link from "next/link";
import BaseBadge from "@/components/shared/BaseBadge";
import BaseButton from "@/components/shared/BaseButton";
import { useShell } from "@/context/ShellContext";
import { formatDate } from "@/lib/format";
import { roleLabel } from "@/lib/permissions";
import type { Board } from "@/types";

export default function BoardGrid({ boards }: { boards: Board[] }) {
  const { openCreateBoard } = useShell();

  if (boards.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-brand-300 bg-brand-50 px-6 py-10 text-center">
        <p className="text-base font-bold">No boards yet</p>
        <p className="mx-auto mt-1 max-w-sm text-sm text-ink-500">
          Create a board for a project, then add columns and cards. You can invite teammates once it exists.
        </p>
        <BaseButton className="mt-5" onClick={openCreateBoard}>
          <Plus aria-hidden="true" size={16} strokeWidth={1.75} />
          New board
        </BaseButton>
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-3">
      {boards.map((board) => (
        <li key={board.id}>
          <Link
            href={`/boards/${board.id}`}
            data-testid="board-card"
            className="flex h-full flex-col gap-3 rounded-2xl border border-line bg-card p-4 transition-transform duration-200 ease-out-soft hover:-translate-y-0.5 hover:bg-panel"
          >
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="grid h-6 min-w-6 place-items-center rounded-[7px] bg-ink-900 px-1 text-[10px] font-extrabold text-white"
              >
                {board.key}
              </span>
              <span className="min-w-0 flex-1 truncate text-[15px] font-bold">{board.name}</span>
              <BaseBadge color={board.my_role === "admin" ? "brand" : "gray"}>{roleLabel[board.my_role]}</BaseBadge>
            </div>
            <div className="mt-auto flex items-center justify-between text-xs text-ink-500">
              <span className="inline-flex items-center gap-1">
                <Users aria-hidden="true" size={14} strokeWidth={1.75} />
                {board.member_count ?? 1} {board.member_count === 1 ? "member" : "members"}
              </span>
              <span>Updated {formatDate(board.updated_at)}</span>
            </div>
          </Link>
        </li>
      ))}
      <li>
        <BaseButton variant="dashed" size="tile" onClick={openCreateBoard}>
          <Plus aria-hidden="true" size={18} strokeWidth={1.75} />
          New board
        </BaseButton>
      </li>
    </ul>
  );
}
