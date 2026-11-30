/**
 * Timeline tab (task 53, R25): one row per card over a 21-day window centred on today. The bar
 * runs from the card's created date to its due date, coloured by its column; cards without a
 * due date say so. Bars are clipped to the window.
 */
import TextButton from "@/components/shared/TextButton";
import { addDays, daysBetween, parseIso } from "@/lib/calendar";
import { cn } from "@/lib/cn";
import { formatShortDate } from "@/lib/format";
import { columnDot } from "@/lib/theme";
import type { Card, ColumnWithCards } from "@/types";

const SPAN = 21;

export default function TimelineView({
  columns,
  visible,
  today,
  onOpenCard,
}: {
  columns: ColumnWithCards[];
  visible: Map<string, Card[]>;
  today: string;
  onOpenCard: (card: Card) => void;
}) {
  const start = addDays(today, -Math.floor(SPAN / 2));
  const days = Array.from({ length: SPAN }, (_, i) => addDays(start, i));
  const pct = (n: number) => `${(n / SPAN) * 100}%`;
  const rows = columns.flatMap((column) => (visible.get(column.id) ?? []).map((card) => ({ card, column })));

  return (
    <div className="overflow-x-auto rounded-2xl border border-line">
      <div className="min-w-[760px]">
        <div className="grid grid-cols-[220px_minmax(0,1fr)] border-b border-line bg-card">
          <div className="px-4 py-2 text-xs font-semibold text-ink-500">Card</div>
          <div className="grid" style={{ gridTemplateColumns: `repeat(${SPAN}, minmax(0, 1fr))` }}>
            {days.map((day) => (
              <div
                key={day}
                className={cn("py-2 text-center text-[10.5px] text-ink-500", day === today && "font-bold text-brand-700")}
              >
                {parseIso(day).getUTCDate()}
              </div>
            ))}
          </div>
        </div>

        {rows.length === 0 && <p className="px-4 py-8 text-sm text-ink-500">No cards to show.</p>}

        {rows.map(({ card, column }) => {
          const created = card.created_at.slice(0, 10);
          const from = Math.max(0, daysBetween(start, created));
          const to = card.due_date ? Math.min(SPAN, daysBetween(start, card.due_date) + 1) : 0;
          const showBar = card.due_date !== null && to > 0 && from < SPAN && to > from;
          return (
            <div key={card.id} className="grid grid-cols-[220px_minmax(0,1fr)] border-t border-line first:border-t-0">
              <div className="flex min-w-0 items-center gap-2 px-4 py-2.5 text-sm">
                <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", columnDot[column.color])} />
                <span className="shrink-0 text-[11px] font-semibold text-ink-500">{card.code}</span>
                <TextButton onClick={() => onOpenCard(card)} className="min-w-0 truncate font-medium">
                  {card.title}
                </TextButton>
              </div>
              <div className="relative h-10">
                <span aria-hidden="true" className="absolute inset-y-0 w-px bg-brand-400" style={{ left: `calc(${pct(daysBetween(start, today))} + ${100 / SPAN / 2}%)` }} />
                {showBar ? (
                  <span
                    className={cn("absolute top-1/2 h-5 -translate-y-1/2 rounded-md", columnDot[column.color])}
                    style={{ left: pct(from), width: pct(to - from) }}
                    title={`${formatShortDate(created)} → ${formatShortDate(card.due_date as string)}`}
                  >
                    <span className="sr-only">
                      From {formatShortDate(created)} to {formatShortDate(card.due_date as string)}
                    </span>
                  </span>
                ) : (
                  <span className="absolute top-1/2 left-3 -translate-y-1/2 text-xs text-ink-400">
                    {card.due_date ? `Due ${formatShortDate(card.due_date)}, outside this window` : "No due date"}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
