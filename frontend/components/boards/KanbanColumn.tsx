"use client";

/**
 * One column (task 23.2, R5.3, R20.7): the coloured header pill with its card count, the cards,
 * the drop placeholder while dragging, and New for adding a card. Fixed width, so the board
 * scrolls sideways on narrow screens (FE-12).
 */
import { Plus } from "lucide-react";
import { useEffect, useRef, type DragEvent, type ReactNode } from "react";
import CardItem from "@/components/cards/CardItem";
import BaseButton from "@/components/shared/BaseButton";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { cn } from "@/lib/cn";
import { columnTone } from "@/lib/theme";
import type { Card, ColumnWithCards } from "@/types";

export default function KanbanColumn({
  column,
  cards,
  today,
  draggingId,
  placeholder,
  isOver,
  savingId,
  enteringIds,
  menu,
  canCreate,
  cardDragProps,
  dropProps,
  onNewCard,
  onOpenCard,
}: {
  column: ColumnWithCards;
  /** The cards to show: all of them, or the ones matching the search and filter. */
  cards: Card[];
  today: string;
  draggingId: string | null;
  placeholder: { index: number; height: number } | null;
  isOver: boolean;
  savingId: string | null;
  enteringIds: ReadonlySet<string>;
  menu: ReactNode;
  canCreate: boolean;
  cardDragProps: (card: Card, index: number) => {
    draggable: boolean;
    onDragStart?: (event: DragEvent<HTMLElement>) => void;
    onDragEnd?: () => void;
  };
  dropProps: { onDragOver: (event: DragEvent<HTMLElement>) => void; onDrop: (event: DragEvent<HTMLElement>) => void };
  onNewCard: () => void;
  onOpenCard: (card: Card) => void;
}) {
  const reduced = usePrefersReducedMotion();
  const countRef = useRef<HTMLSpanElement>(null);
  const previousCount = useRef(column.cards.length);
  const headingId = `column-heading-${column.id}`;

  // R33.5: the count gives a small bump when it changes.
  useEffect(() => {
    const count = column.cards.length;
    if (count !== previousCount.current && !reduced && countRef.current?.animate) {
      countRef.current.animate([{ transform: "scale(1)" }, { transform: "scale(1.35)" }, { transform: "scale(1)" }], {
        duration: 320,
        easing: "ease-out",
      });
    }
    previousCount.current = count;
  }, [column.cards.length, reduced]);

  const items: ReactNode[] = [];
  let visibleIndex = 0;
  const ph = placeholder && (
    <div
      key="placeholder"
      aria-hidden="true"
      className="rounded-[15px] border-[1.5px] border-dashed border-ink-300 bg-panel/60 animate-fade-in"
      style={{ height: placeholder.height }}
    />
  );
  cards.forEach((card, index) => {
    if (card.id === draggingId) {
      // Stays mounted, hidden, in its original place: removing it would end the drag.
      items.push(<CardItem key={card.id} card={card} today={today} hidden dragProps={cardDragProps(card, index)} />);
      return;
    }
    if (placeholder && visibleIndex === placeholder.index) items.push(ph);
    items.push(
      <CardItem
        key={card.id}
        card={card}
        today={today}
        saving={savingId === card.id}
        entering={enteringIds.has(card.id)}
        dragProps={cardDragProps(card, index)}
        onOpen={() => onOpenCard(card)}
      />,
    );
    visibleIndex++;
  });
  if (placeholder && placeholder.index >= visibleIndex) items.push(ph);

  return (
    <section
      data-testid={`column-${column.id}`}
      data-column-id={column.id}
      data-flip-id={`col-${column.id}`}
      aria-labelledby={headingId}
      {...dropProps}
      className={cn(
        "flex w-72 shrink-0 flex-col rounded-2xl p-1.5 transition-colors duration-200",
        isOver ? "bg-brand-500/6" : "bg-transparent",
      )}
    >
      <header className="flex items-center justify-between gap-2 px-0.5 pb-3">
        <h2 id={headingId}>
          <span className={cn("inline-flex items-center gap-2 rounded-lg px-2.5 py-1 text-sm font-medium", columnTone[column.color])}>
            {column.name}
            <span
              ref={countRef}
              className="inline-grid h-5 min-w-5 place-items-center rounded-md bg-panel/80 px-1 text-[11px] font-bold tabular-nums"
            >
              {cards.length}
              <span className="sr-only"> cards</span>
            </span>
          </span>
        </h2>
        {menu}
      </header>

      <div data-card-list className="relative flex min-h-16 flex-col gap-2.5">
        {items}
      </div>

      {canCreate && (
        <BaseButton variant="secondary" size="sm" onClick={onNewCard} className="mt-2.5 w-full" aria-label={`New card in ${column.name}`}>
          <Plus aria-hidden="true" size={14} strokeWidth={1.75} />
          New
        </BaseButton>
      )}
    </section>
  );
}
