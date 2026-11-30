"use client";

/**
 * Kanban / Timeline / Calendar tabs on a board (task 52, design 6.11). The highlight slides
 * under the active tab (design 6.10, 280 ms); its position is set on the element directly, so
 * moving it never re-renders the board.
 */
import { CalendarDays, ChartGantt, Columns3, type LucideIcon } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/cn";

export type BoardView = "kanban" | "timeline" | "calendar";

const TABS: Array<{ id: BoardView; label: string; icon: LucideIcon }> = [
  { id: "kanban", label: "Kanban", icon: Columns3 },
  { id: "timeline", label: "Timeline", icon: ChartGantt },
  { id: "calendar", label: "Calendar", icon: CalendarDays },
];

export default function BoardViewTabs({ view, onChange }: { view: BoardView; onChange: (view: BoardView) => void }) {
  const list = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const active = list.current?.querySelector<HTMLElement>(`[data-tab="${view}"]`);
    if (!active || !thumb.current) return;
    thumb.current.style.width = `${active.offsetWidth}px`;
    thumb.current.style.transform = `translateX(${active.offsetLeft - 4}px)`;
  }, [view]);

  return (
    <div ref={list} role="tablist" aria-label="Board view" className="relative inline-flex gap-0.5 rounded-xl bg-surface p-1">
      <span
        ref={thumb}
        aria-hidden="true"
        className="absolute top-1 bottom-1 left-1 rounded-[9px] bg-panel shadow-sm transition-[transform,width] duration-[280ms] ease-out-soft"
      />
      {TABS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          role="tab"
          data-tab={id}
          aria-selected={view === id}
          onClick={() => onChange(id)}
          className={cn(
            "relative z-10 inline-flex items-center gap-1.5 rounded-[9px] px-3 py-1.5 text-[13px] transition-colors duration-200",
            view === id ? "font-semibold text-ink-900" : "text-ink-700 hover:text-ink-900",
          )}
        >
          <Icon aria-hidden="true" size={16} strokeWidth={1.75} />
          {label}
        </button>
      ))}
    </div>
  );
}
