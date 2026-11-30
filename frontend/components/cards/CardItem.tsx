import { CalendarDays, CircleCheck, Flag, Link2, MessageSquare } from "lucide-react";
import type { DragEvent } from "react";
import Avatar from "@/components/shared/Avatar";
import BaseBadge from "@/components/shared/BaseBadge";
import TextButton from "@/components/shared/TextButton";
import { isOverdue } from "@/lib/board";
import { cn } from "@/lib/cn";
import { formatShortDate } from "@/lib/format";
import { priorityLabel, priorityTone } from "@/lib/theme";
import type { Card } from "@/types";

/**
 * One card on the board (task 23.2, R7.6, R20.6). Shows the code, priority, title, due date
 * (red when overdue), assignee, comment count, and created date. Drag props come from
 * useDragAndDrop; the ghost renders the same component with `lifted`.
 */
export default function CardItem({
  card,
  today,
  dragProps,
  hidden,
  saving,
  entering,
  lifted,
  onOpen,
}: {
  card: Card;
  /** Opens CardDetailModal: a click anywhere on the card, or Enter on its title. */
  onOpen?: () => void;
  /** "YYYY-MM-DD", computed once per board render so every card agrees. */
  today: string;
  dragProps?: {
    draggable: boolean;
    onDragStart?: (event: DragEvent<HTMLElement>) => void;
    onDragEnd?: () => void;
  };
  /** The card being dragged stays in the DOM (so dragend still fires) but is hidden. */
  hidden?: boolean;
  saving?: boolean;
  entering?: boolean;
  lifted?: boolean;
}) {
  const overdue = isOverdue(card, today);
  const done = card.completed_at !== null;

  return (
    <article
      data-testid={lifted ? undefined : `card-${card.id}`}
      data-card-id={lifted ? undefined : card.id}
      data-flip-id={lifted ? undefined : card.id}
      data-dragging={hidden ? "" : undefined}
      hidden={hidden}
      aria-busy={saving || undefined}
      aria-label={`${card.code}: ${card.title}`}
      {...dragProps}
      onClick={onOpen}
      className={cn(
        "relative flex flex-col gap-2 rounded-[15px] border border-line p-3.5 text-left",
        dragProps?.draggable ? "cursor-grab active:cursor-grabbing" : onOpen && "cursor-pointer",
        // Background set per branch: cn() doesn't resolve two bg-* classes.
        lifted
          ? "origin-[30%_25%] bg-panel shadow-2xl shadow-ink-900/25 animate-lift"
          : "bg-card hover:bg-panel hover:shadow-lg hover:shadow-ink-900/5",
        saving && "ring-2 ring-brand-300",
        entering && "animate-card-in",
      )}
    >
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-500">
          <Link2 aria-hidden="true" size={14} strokeWidth={1.75} />
          {card.code}
        </span>
        <BaseBadge color={priorityTone[card.priority]} icon={<Flag size={14} strokeWidth={1.75} />}>
          {priorityLabel[card.priority]}
        </BaseBadge>
        {done && (
          <span className="ml-auto inline-flex text-green-600" title="Completed">
            <CircleCheck aria-hidden="true" size={16} strokeWidth={1.75} />
            <span className="sr-only">Completed</span>
          </span>
        )}
      </div>

      <h3 className={cn("text-sm leading-snug font-semibold", done && "text-ink-500 line-through decoration-ink-300")}>
        {onOpen ? (
          <TextButton
            onClick={(event) => {
              event.stopPropagation(); // the card's own click would open it a second time
              onOpen();
            }}
          >
            {card.title}
          </TextButton>
        ) : (
          card.title
        )}
      </h3>
      {card.description && <p className="line-clamp-2 text-xs text-ink-500">{card.description}</p>}

      {card.due_date && (
        <p className={cn("inline-flex items-center gap-1 text-xs", overdue ? "font-semibold text-red-600" : "text-ink-500")}>
          <CalendarDays aria-hidden="true" size={14} strokeWidth={1.75} />
          {overdue ? "Overdue: " : "Due "}
          {formatShortDate(card.due_date)}
        </p>
      )}

      <div className="mt-0.5 flex items-center gap-2 text-[11px] text-ink-500">
        {card.assignee ? (
          <Avatar id={card.assignee.id} name={card.assignee.name} />
        ) : (
          <span className="text-ink-400">Unassigned</span>
        )}
        <span className="ml-auto inline-flex items-center gap-1" title="Comments">
          <MessageSquare aria-hidden="true" size={14} strokeWidth={1.75} />
          {card.comment_count}
          <span className="sr-only">comments</span>
        </span>
        <span aria-hidden="true" className="h-3 w-px bg-line" />
        <span>{formatShortDate(card.created_at)}</span>
      </div>
    </article>
  );
}
