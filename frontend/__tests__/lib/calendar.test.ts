import { activitySentence } from "@/lib/activity";
import { addMonths, daysBetween, isInMonth, monthGrid, monthLabel } from "@/lib/calendar";
import type { Activity } from "@/types";

describe("monthGrid (R24.3)", () => {
  it("is 42 days starting on the Monday on or before the 1st", () => {
    const grid = monthGrid({ year: 2026, month: 11 }); // December 2026 starts on a Tuesday
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBe("2026-11-30");
    expect(grid[1]).toBe("2026-12-01");
    expect(new Date(`${grid[0]}T00:00:00Z`).getUTCDay()).toBe(1);
  });

  it("starts on the 1st when the month starts on a Monday", () => {
    expect(monthGrid({ year: 2026, month: 5 })[0]).toBe("2026-06-01");
  });

  it("knows which days belong to the month", () => {
    const m = { year: 2026, month: 11 };
    expect(isInMonth("2026-11-30", m)).toBe(false);
    expect(isInMonth("2026-12-31", m)).toBe(true);
  });

  it("moves across years", () => {
    expect(addMonths({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 });
    expect(addMonths({ year: 2026, month: 0 }, -1)).toEqual({ year: 2025, month: 11 });
    expect(monthLabel({ year: 2026, month: 11 })).toBe("December 2026");
    expect(daysBetween("2026-11-30", "2026-12-02")).toBe(2);
  });
});

describe("activitySentence (R23.3)", () => {
  const base = {
    id: "a1",
    board: { id: "b1", name: "Website Redesign" },
    actor: { id: "u1", name: "Bea Santos" },
    created_at: "2026-11-30T10:00:00Z",
  };
  const card = { id: "c1", code: "WEB-4", title: "Rebuild the navigation bar" };

  it.each<[Activity, string]>([
    [{ ...base, type: "card_moved", detail: "WEB-4 to Under Review", card }, "moved WEB-4 to Under Review"],
    [{ ...base, type: "card_created", detail: "WEB-4 Rebuild the navigation bar", card }, "created WEB-4 Rebuild the navigation bar"],
    [{ ...base, type: "comment_added", detail: "on WEB-4", card }, "commented on WEB-4 Rebuild the navigation bar"],
    [{ ...base, type: "card_completed", detail: "WEB-4", card }, "completed WEB-4 Rebuild the navigation bar"],
    [{ ...base, type: "member_added", detail: "Daniel Lim", card: null }, "added Daniel Lim to the board"],
  ])("%#: %s", (activity, expected) => {
    expect(activitySentence(activity)).toBe(expected);
  });
});
