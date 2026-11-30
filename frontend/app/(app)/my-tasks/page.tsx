import { CalendarDays, CircleCheck, Flag, ListChecks } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import PagePanel from "@/components/layout/PagePanel";
import BaseBadge from "@/components/shared/BaseBadge";
import IconTile from "@/components/shared/IconTile";
import { isOverdue } from "@/lib/board";
import { cn } from "@/lib/cn";
import { formatShortDate, todayUtc } from "@/lib/format";
import { serverApi } from "@/lib/serverAuth";
import { priorityLabel, priorityTone } from "@/lib/theme";
import type { MyTask } from "@/types";

export const metadata: Metadata = { title: "My Tasks" };

/** Open cards first, soonest due first; cards without a due date after those that have one. */
function byUrgency(a: MyTask, b: MyTask): number {
  if ((a.completed_at === null) !== (b.completed_at === null)) return a.completed_at === null ? -1 : 1;
  if (a.due_date !== b.due_date) {
    if (a.due_date === null) return 1;
    if (b.due_date === null) return -1;
    return a.due_date < b.due_date ? -1 : 1;
  }
  return a.number - b.number;
}

/**
 * My Tasks (task 26, R13.3, R13.4). A Server Component (FE-02): every card assigned to you,
 * grouped under its board, with a link to the board.
 */
export default async function MyTasksPage() {
  const tasks = await serverApi<MyTask[]>("/api/cards?assignee=me");
  const today = todayUtc();
  const groups = new Map<string, { name: string; tasks: MyTask[] }>();
  for (const task of tasks) {
    const group = groups.get(task.board_id) ?? { name: task.board_name, tasks: [] };
    group.tasks.push(task);
    groups.set(task.board_id, group);
  }
  const open = tasks.filter((t) => t.completed_at === null).length;

  return (
    <PagePanel
      title="My Tasks"
      subtitle={
        tasks.length === 0
          ? "Cards assigned to you show up here."
          : `${open} open · ${tasks.length - open} completed · across ${groups.size} ${groups.size === 1 ? "board" : "boards"}`
      }
    >
      {tasks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line px-6 py-12 text-center">
          <IconTile className="mx-auto">
            <ListChecks size={18} strokeWidth={1.75} />
          </IconTile>
          <p className="mt-4 text-base font-bold">Nothing assigned to you</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-ink-500">
            When someone assigns you a card, or you assign one to yourself, it appears here.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {[...groups.entries()].map(([boardId, group]) => (
            <section key={boardId} aria-labelledby={`board-${boardId}`}>
              <div className="mb-2.5 flex items-baseline justify-between gap-3">
                <h2 id={`board-${boardId}`} className="text-[17px] font-bold tracking-tight">
                  {group.name}
                </h2>
                <Link href={`/boards/${boardId}`} className="text-sm font-semibold text-brand-600 hover:text-brand-700">
                  Open board
                </Link>
              </div>
              <ul className="overflow-hidden rounded-2xl border border-line">
                {[...group.tasks].sort(byUrgency).map((task) => {
                  const done = task.completed_at !== null;
                  const overdue = isOverdue(task, today);
                  return (
                    <li key={task.id} className="border-t border-line first:border-t-0">
                      <Link
                        href={`/boards/${boardId}`}
                        className="flex flex-wrap items-center gap-x-3 gap-y-1.5 bg-card px-4 py-3 hover:bg-panel"
                      >
                        <span className="w-16 shrink-0 text-xs font-semibold text-ink-500">{task.code}</span>
                        <span className={cn("min-w-0 flex-1 basis-48 text-sm font-semibold", done && "text-ink-500 line-through decoration-ink-300")}>
                          {task.title}
                        </span>
                        <BaseBadge color="gray">{task.column_name}</BaseBadge>
                        <BaseBadge color={priorityTone[task.priority]} icon={<Flag size={14} strokeWidth={1.75} />}>
                          {priorityLabel[task.priority]}
                        </BaseBadge>
                        <span
                          className={cn(
                            "inline-flex w-32 items-center gap-1 text-xs whitespace-nowrap",
                            overdue ? "font-semibold text-red-600" : "text-ink-500",
                          )}
                        >
                          {done ? (
                            <>
                              <CircleCheck aria-hidden="true" size={14} strokeWidth={1.75} className="text-green-600" />
                              Completed
                            </>
                          ) : task.due_date ? (
                            <>
                              <CalendarDays aria-hidden="true" size={14} strokeWidth={1.75} />
                              {overdue ? "Overdue: " : "Due "}
                              {formatShortDate(task.due_date)}
                            </>
                          ) : (
                            "No due date"
                          )}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </PagePanel>
  );
}
