import { STEP, orderAtIndex, orderBetween } from "@/lib/ordering";

describe("orderBetween (DB-03)", () => {
  it("gives the first item in an empty list 1024", () => {
    expect(orderBetween()).toBe(STEP);
    expect(STEP).toBe(1024);
  });

  it("appends one step after the last item", () => {
    expect(orderBetween(2048, null)).toBe(3072);
  });

  it("puts a card at the top at half the first order", () => {
    expect(orderBetween(null, 1024)).toBe(512);
  });

  it("puts a card between two others at the midpoint", () => {
    expect(orderBetween(1024, 2048)).toBe(1536);
  });

  it("treats 0 as a real order, not as missing", () => {
    expect(orderBetween(0, 1)).toBe(0.5);
  });
});

describe("orderAtIndex", () => {
  const siblings = [1024, 2048, 3072];

  it("drops at the top, middle, and bottom", () => {
    expect(orderAtIndex(siblings, 0)).toBe(512);
    expect(orderAtIndex(siblings, 1)).toBe(1536);
    expect(orderAtIndex(siblings, 3)).toBe(4096);
  });

  it("clamps an index outside the list", () => {
    expect(orderAtIndex(siblings, -5)).toBe(512);
    expect(orderAtIndex(siblings, 99)).toBe(4096);
  });

  it("handles an empty column", () => {
    expect(orderAtIndex([], 0)).toBe(1024);
  });
});
