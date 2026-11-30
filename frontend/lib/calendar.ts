/**
 * Month-grid maths for the Calendar (R24.3) and the board's Timeline (R25). Everything works on
 * "YYYY-MM-DD" strings in UTC, so the server and the browser agree on what day it is.
 */

export interface Month {
  year: number;
  /** 0 = January */
  month: number;
}

export function iso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function parseIso(day: string): Date {
  return new Date(`${day}T00:00:00Z`);
}

export function addDays(day: string, n: number): string {
  const d = parseIso(day);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
}

export function monthOf(day: string): Month {
  const d = parseIso(day);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
}

export function addMonths(m: Month, n: number): Month {
  const d = new Date(Date.UTC(m.year, m.month + n, 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
}

/** Six Monday-first weeks covering the month: 42 days, the first one a Monday. */
export function monthGrid(m: Month): string[] {
  const first = new Date(Date.UTC(m.year, m.month, 1));
  const mondayOffset = (first.getUTCDay() + 6) % 7; // Monday = 0
  const start = iso(new Date(Date.UTC(m.year, m.month, 1 - mondayOffset)));
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

export function isInMonth(day: string, m: Month): boolean {
  const d = parseIso(day);
  return d.getUTCFullYear() === m.year && d.getUTCMonth() === m.month;
}

export function monthLabel(m: Month): string {
  return new Date(Date.UTC(m.year, m.month, 1)).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** "Monday 30 November" */
export function dayLabel(day: string): string {
  return parseIso(day).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
}

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

/** Whole days from `a` to `b` (both "YYYY-MM-DD"). */
export function daysBetween(a: string, b: string): number {
  return Math.round((parseIso(b).getTime() - parseIso(a).getTime()) / 86_400_000);
}
