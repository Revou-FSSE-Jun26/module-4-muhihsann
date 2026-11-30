"use client";

/**
 * Month calendar of due dates (task 54, R24.3), used on /calendar and in a board's Calendar tab.
 * Monday-first grid, cards as chips on their due date, today highlighted, Previous / Next /
 * Today, and the selected day's cards listed underneath.
 */
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import BaseBadge from "@/components/shared/BaseBadge";
import BaseButton from "@/components/shared/BaseButton";
import IconButton from "@/components/shared/IconButton";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { apiClient } from "@/lib/apiClient";
import { WEEKDAYS, addMonths, dayLabel, isInMonth, monthGrid, monthLabel, monthOf, type Month } from "@/lib/calendar";
import { cn } from "@/lib/cn";
import { todayUtc } from "@/lib/format";
import { columnTone, priorityLabel, priorityTone } from "@/lib/theme";
import type { CalendarCard } from "@/types";

const MAX_CHIPS = 2;

export default function MonthCalendar({ boardId }: { boardId?: string }) {
  const { handleError } = useErrorHandler();
  const today = todayUtc();
  const [month, setMonth] = useState<Month>(() => monthOf(today));
  const [selected, setSelected] = useState(today);
  const [cards, setCards] = useState<CalendarCard[] | null>(null);
  const days = useMemo(() => monthGrid(month), [month]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ from: days[0], to: days[days.length - 1] });
    if (boardId) params.set("board_id", boardId);
    apiClient<CalendarCard[]>(`/api/calendar?${params}`)
      .then((list) => active && setCards(list))
      .catch((error) => {
        if (!active) return;
        setCards([]);
        handleError(error);
      });
    return () => {
      active = false;
    };
  }, [days, boardId, handleError]);

  const byDay = useMemo(() => {
    const map = new Map<string, CalendarCard[]>();
    for (const card of cards ?? []) {
      if (!card.due_date) continue;
      map.set(card.due_date, [...(map.get(card.due_date) ?? []), card]);
    }
    return map;
  }, [cards]);
  const selectedCards = byDay.get(selected) ?? [];

  function go(next: Month, day?: string) {
    setMonth(next);
    setCards(null);
    if (day) setSelected(day);
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
      <section aria-label="Month">
        <div className="mb-3 flex items-center gap-2">
          <h2 className="mr-auto text-[17px] font-bold tracking-tight" aria-live="polite">
            {monthLabel(month)}
          </h2>
          <BaseButton variant="secondary" size="sm" onClick={() => go(monthOf(today), today)}>
            Today
          </BaseButton>
          <IconButton label="Previous month" variant="boxed" size="sm" onClick={() => go(addMonths(month, -1))}>
            <ChevronLeft aria-hidden="true" size={16} strokeWidth={1.75} />
          </IconButton>
          <IconButton label="Next month" variant="boxed" size="sm" onClick={() => go(addMonths(month, 1))}>
            <ChevronRight aria-hidden="true" size={16} strokeWidth={1.75} />
          </IconButton>
        </div>

        <div className="overflow-hidden rounded-2xl border border-line">
          <div className="grid grid-cols-7 bg-card text-center text-[11px] font-semibold text-ink-500">
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-2">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {days.map((day) => {
              const list = byDay.get(day) ?? [];
              const inMonth = isInMonth(day, month);
              const isToday = day === today;
              const isSelected = day === selected;
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={`${dayLabel(day)}, ${list.length} ${list.length === 1 ? "card" : "cards"} due`}
                  onClick={() => setSelected(day)}
                  className={cn(
                    "flex min-h-14 flex-col gap-1 border-t border-l border-line p-1.5 text-left align-top sm:min-h-24",
                    "[&:nth-child(7n+1)]:border-l-0",
                    inMonth ? "bg-panel" : "bg-surface text-ink-400",
                    isSelected && "ring-2 ring-brand-300 ring-inset",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-6 place-items-center rounded-full text-xs font-semibold",
                      isToday && "bg-brand-gradient text-white",
                    )}
                  >
                    {Number(day.slice(8))}
                  </span>
                  <span className="hidden flex-col gap-1 sm:flex">
                    {list.slice(0, MAX_CHIPS).map((card) => (
                      <span
                        key={card.id}
                        className={cn("truncate rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold", columnTone[card.column_color])}
                      >
                        {card.code} {card.title}
                      </span>
                    ))}
                    {list.length > MAX_CHIPS && <span className="pl-1 text-[10.5px] text-ink-500">+{list.length - MAX_CHIPS} more</span>}
                  </span>
                  {list.length > 0 && <span aria-hidden="true" className="mx-auto mt-auto size-1.5 rounded-full bg-brand-400 sm:hidden" />}
                </button>
              );
            })}
          </div>
        </div>
        {cards === null && <p className="mt-2 text-xs text-ink-500">Loading due dates…</p>}
      </section>

      <section aria-labelledby="day-heading" className="rounded-2xl border border-line p-4">
        <h2 id="day-heading" className="text-sm font-bold">
          {dayLabel(selected)}
        </h2>
        {selectedCards.length === 0 ? (
          <p className="mt-2 text-sm text-ink-500">Nothing due.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {selectedCards.map((card) => (
              <li key={card.id}>
                <Link
                  href={`/boards/${card.board_id}`}
                  className="block rounded-xl border border-line bg-card p-3 hover:bg-panel"
                >
                  <span className="flex items-center gap-2 text-[11px] font-semibold text-ink-500">
                    {card.code}
                    <BaseBadge color={priorityTone[card.priority]}>{priorityLabel[card.priority]}</BaseBadge>
                  </span>
                  <span className="mt-1 block text-sm font-semibold text-ink-900">{card.title}</span>
                  <span className="mt-1 block text-xs text-ink-500">
                    {card.board_name} · {card.column_name}
                    {card.assignee ? ` · ${card.assignee.name}` : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
