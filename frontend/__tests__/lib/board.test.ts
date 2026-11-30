import { addCard, applyMoveResult, isOverdue, matches, moveCard } from "@/lib/board";
import { card, column } from "../helpers/board";

const board = () => [
  column("todo", "Not Started", 1024, [card("1", "todo", 1024), card("2", "todo", 2048)]),
  column("done", "Completed", 2048, [card("3", "done", 1024)]),
];

describe("moveCard", () => {
  it("moves a card to another column, sorted by order", () => {
    const next = moveCard(board(), "1", "done", 512);

    expect(next[0].cards.map((c) => c.id)).toEqual(["2"]);
    expect(next[1].cards.map((c) => c.id)).toEqual(["1", "3"]);
    expect(next[1].cards[0]).toMatchObject({ column_id: "done", order: 512 });
  });

  it("reorders within a column", () => {
    expect(moveCard(board(), "1", "todo", 3072)[0].cards.map((c) => c.id)).toEqual(["2", "1"]);
  });

  it("leaves the board alone for an unknown card or column", () => {
    const before = board();
    expect(moveCard(before, "nope", "done", 1)).toBe(before);
    expect(moveCard(before, "1", "nope", 1)).toBe(before);
  });
});

describe("applyMoveResult", () => {
  it("uses the server's card and renumbered orders (DB-04)", () => {
    const moved = moveCard(board(), "1", "done", 1024.0000001);
    const next = applyMoveResult(moved, {
      card: card("1", "done", 2048, { title: "From server" }),
      rebalanced: [
        { id: "3", order: 1024 },
        { id: "1", order: 2048 },
      ],
    });

    expect(next[1].cards.map((c) => [c.id, c.order])).toEqual([
      ["3", 1024],
      ["1", 2048],
    ]);
    expect(next[1].cards[1].title).toBe("From server");
  });
});

describe("addCard, matches, isOverdue", () => {
  it("adds a new card at its place", () => {
    expect(addCard(board(), card("9", "done", 4096))[1].cards.map((c) => c.id)).toEqual(["3", "9"]);
  });

  it("filters by title, case-insensitive, and by priority", () => {
    const c = card("1", "todo", 1, { title: "Fix the Checkout bug", priority: "urgent" });
    expect(matches(c, { query: "checkout", priorities: new Set() })).toBe(true);
    expect(matches(c, { query: "login", priorities: new Set() })).toBe(false);
    expect(matches(c, { query: "", priorities: new Set(["urgent"]) })).toBe(true);
    expect(matches(c, { query: "checkout", priorities: new Set(["low"]) })).toBe(false);
  });

  it("marks past-due cards that aren't completed (R20.6)", () => {
    expect(isOverdue({ due_date: "2026-11-28", completed_at: null }, "2026-11-29")).toBe(true);
    expect(isOverdue({ due_date: "2026-11-29", completed_at: null }, "2026-11-29")).toBe(false);
    expect(isOverdue({ due_date: "2026-11-28", completed_at: "2026-11-27T00:00:00Z" }, "2026-11-29")).toBe(false);
    expect(isOverdue({ due_date: null, completed_at: null }, "2026-11-29")).toBe(false);
  });
});
