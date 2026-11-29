/**
 * FLOAT order maths for cards and columns (DB-03, design 4). The server validates the result
 * (a positive float) and renumbers a column when two orders get closer than 1e-6 (DB-04).
 */
export const STEP = 1024;

/** Order for an item placed between `prev` and `next`. Either side may be missing. */
export function orderBetween(prev?: number | null, next?: number | null): number {
  const hasPrev = typeof prev === "number";
  const hasNext = typeof next === "number";
  if (hasPrev && hasNext) return (prev + next) / 2; // between two items
  if (hasNext) return next / 2; // top of the list
  if (hasPrev) return prev + STEP; // bottom of the list
  return STEP; // first item in an empty list
}

/**
 * Order for an item dropped at `index` among `siblingOrders`: the other items' orders, sorted
 * ascending, without the item being moved.
 */
export function orderAtIndex(siblingOrders: readonly number[], index: number): number {
  const i = Math.min(Math.max(index, 0), siblingOrders.length);
  return orderBetween(i > 0 ? siblingOrders[i - 1] : null, i < siblingOrders.length ? siblingOrders[i] : null);
}
