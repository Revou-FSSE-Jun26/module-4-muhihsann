"use client";

/**
 * Board analytics for Admins (task 23.7, R11.6): cards per column, cards completed this week,
 * and what each member did on this board. Fetched when opened; the API returns 403 to Users.
 */
import { useEffect, useState } from "react";
import BaseModal from "@/components/shared/BaseModal";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { apiClient } from "@/lib/apiClient";
import { cn } from "@/lib/cn";
import { formatShortDate } from "@/lib/format";
import { columnDot } from "@/lib/theme";
import type { Analytics, ColumnColor } from "@/types";

export default function AnalyticsPanel({
  boardId,
  colors,
  onClose,
}: {
  boardId: string;
  /** Column colours by id, so each bar matches its column. */
  colors: Record<string, ColumnColor>;
  onClose: () => void;
}) {
  const { handleError } = useErrorHandler();
  const [data, setData] = useState<Analytics | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    apiClient<Analytics>(`/api/boards/${boardId}/analytics`)
      .then((a) => active && setData(a))
      .catch((error) => {
        if (!active) return;
        setFailed(true);
        handleError(error);
      });
    return () => {
      active = false;
    };
  }, [boardId, handleError]);

  const total = data?.cards_per_column.reduce((n, c) => n + c.card_count, 0) ?? 0;
  const widest = Math.max(1, ...(data?.cards_per_column.map((c) => c.card_count) ?? [1]));

  return (
    <BaseModal open onClose={onClose} title="Analytics" description="This board, right now." size="lg">
      {!data ? (
        <p className="text-sm text-ink-500">{failed ? "Couldn't load the analytics." : "Loading…"}</p>
      ) : (
        <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_200px]">
          <section aria-labelledby="per-column">
            <h3 id="per-column" className="text-sm font-bold">
              Cards per column <span className="font-normal text-ink-500">· {total} in total</span>
            </h3>
            <ul className="mt-3 flex flex-col gap-2.5">
              {data.cards_per_column.map((c) => (
                <li key={c.column_id} className="grid grid-cols-[110px_minmax(0,1fr)_28px] items-center gap-2 text-sm">
                  <span className="truncate text-ink-700">{c.column_name}</span>
                  <span className="h-2.5 overflow-hidden rounded-full bg-surface">
                    <span
                      className={cn("block h-full rounded-full", columnDot[colors[c.column_id] ?? "gray"])}
                      style={{ width: `${(c.card_count / widest) * 100}%` }}
                    />
                  </span>
                  <span className="text-right font-semibold tabular-nums">{c.card_count}</span>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="this-week" className="rounded-2xl border border-line p-4">
            <h3 id="this-week" className="text-sm font-bold">
              Completed this week
            </h3>
            <p className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums">{data.completed_this_week}</p>
            <p className="mt-1 text-xs text-ink-500">since Monday {formatShortDate(data.week_start)}</p>
          </section>

          <section aria-labelledby="by-member" className="md:col-span-2">
            <h3 id="by-member" className="text-sm font-bold">
              By member
            </h3>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[420px] text-sm">
                <thead>
                  <tr className="text-left text-xs text-ink-500">
                    <th className="py-2 font-semibold">Member</th>
                    <th className="py-2 text-right font-semibold">Created</th>
                    <th className="py-2 text-right font-semibold">Assigned</th>
                    <th className="py-2 text-right font-semibold">Comments</th>
                  </tr>
                </thead>
                <tbody>
                  {data.member_activity.map((m) => (
                    <tr key={m.user_id} className="border-t border-line">
                      <td className="py-2">{m.name}</td>
                      <td className="py-2 text-right tabular-nums">{m.cards_created}</td>
                      <td className="py-2 text-right tabular-nums">{m.cards_assigned}</td>
                      <td className="py-2 text-right tabular-nums">{m.comments}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </BaseModal>
  );
}
