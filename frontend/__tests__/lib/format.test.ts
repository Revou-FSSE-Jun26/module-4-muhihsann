import { formatDate, formatMinutes } from "@/lib/format";

describe("formatMinutes", () => {
  it.each([
    [0, "0m"],
    [45, "45m"],
    [60, "1h 00m"],
    [750, "12h 30m"],
    [-5, "0m"],
  ])("%p -> %p", (minutes, expected) => {
    expect(formatMinutes(minutes)).toBe(expected);
  });
});

describe("formatDate", () => {
  it("formats in UTC, so a late-night update shows the same day everywhere", () => {
    expect(formatDate("2026-11-29T23:30:00Z")).toBe("29 Nov 2026");
  });
});
