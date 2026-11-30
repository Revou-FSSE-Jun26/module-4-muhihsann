/**
 * Pure board-state helpers for the Kanban view (FE-09). Every function returns new arrays, so
 * React sees the change, and keeps columns and cards sorted by `order` (DB-03).
 */
import type { Card, ColumnWithCards, MoveResult, Priority } from "@/types";

const byOrder = <T extends { order: number }>(a: T, b: T) => a.order - b.order;

/** Move a card to `toColumnId` with a new `order`. Unknown ids leave the board unchanged. */
export function moveCard(columns: ColumnWithCards[], cardId: string, toColumnId: string, order: number): ColumnWithCards[] {
  const card = columns.flatMap((c) => c.cards).find((c) => c.id === cardId);
  if (!card || !columns.some((c) => c.id === toColumnId)) return columns;
  const moved: Card = { ...card, column_id: toColumnId, order };
  return columns.map((column) => {
    const others = column.cards.filter((c) => c.id !== cardId);
    if (column.id !== toColumnId) return others.length === column.cards.length ? column : { ...column, cards: others };
    return { ...column, cards: [...others, moved].sort(byOrder) };
  });
}

/** Apply the server's answer to a move: its copy of the card, and any renumbered orders (DB-04). */
export function applyMoveResult(columns: ColumnWithCards[], result: MoveResult): ColumnWithCards[] {
  const orders = new Map(result.rebalanced.map((r) => [r.id, r.order]));
  return columns.map((column) => {
    if (column.id !== result.card.column_id && !column.cards.some((c) => orders.has(c.id))) return column;
    const cards = column.cards
      .filter((c) => c.id !== result.card.id)
      .map((c) => (orders.has(c.id) ? { ...c, order: orders.get(c.id) as number } : c));
    if (column.id === result.card.column_id) cards.push(result.card);
    return { ...column, cards: cards.sort(byOrder) };
  });
}

/** Add a newly created card to its column. */
export function addCard(columns: ColumnWithCards[], card: Card): ColumnWithCards[] {
  return columns.map((column) =>
    column.id === card.column_id ? { ...column, cards: [...column.cards, card].sort(byOrder) } : column,
  );
}

export interface CardFilter {
  query: string;
  priorities: ReadonlySet<Priority>;
}

export function isFiltering(filter: CardFilter): boolean {
  return filter.query.trim() !== "" || filter.priorities.size > 0;
}

/** Case-insensitive title search (R14.1) combined with the priority filter (R31.1). */
export function matches(card: Card, filter: CardFilter): boolean {
  const query = filter.query.trim().toLowerCase();
  if (query && !card.title.toLowerCase().includes(query)) return false;
  if (filter.priorities.size > 0 && !filter.priorities.has(card.priority)) return false;
  return true;
}

/** Past its due date and not completed (R20.6). Both dates are "YYYY-MM-DD", so they compare as text. */
export function isOverdue(card: Pick<Card, "due_date" | "completed_at">, today: string): boolean {
  return card.due_date !== null && card.completed_at === null && card.due_date < today;
}

/** Swap in the server's copy of a card after an edit. */
export function replaceCard(columns: ColumnWithCards[], card: Card): ColumnWithCards[] {
  return columns.map((column) =>
    column.cards.some((c) => c.id === card.id)
      ? { ...column, cards: column.cards.map((c) => (c.id === card.id ? card : c)) }
      : column,
  );
}

export function removeCard(columns: ColumnWithCards[], cardId: string): ColumnWithCards[] {
  return columns.map((column) =>
    column.cards.some((c) => c.id === cardId) ? { ...column, cards: column.cards.filter((c) => c.id !== cardId) } : column,
  );
}

export function findCard(columns: ColumnWithCards[], cardId: string): Card | undefined {
  for (const column of columns) {
    const card = column.cards.find((c) => c.id === cardId);
    if (card) return card;
  }
  return undefined;
}
