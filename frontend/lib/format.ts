/**
 * Display formats shared by the Dashboard and later pages. Dates are formatted in UTC with a
 * fixed locale, so the server and the browser render the same text (no hydration mismatch).
 */

/** 750 -> "12h 30m", 45 -> "45m", 0 -> "0m". */
export function formatMinutes(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours === 0) return `${rest}m`;
  return `${hours}h ${String(rest).padStart(2, "0")}m`;
}

/** "2026-11-29T08:00:00Z" -> "29 Nov 2026". */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** "2026-12-02" or an ISO timestamp -> "2 Dec". */
export function formatShortDate(value: string): string {
  const iso = value.length === 10 ? `${value}T00:00:00Z` : value;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

/** Today as "YYYY-MM-DD" in UTC: the same on the server and in the browser. */
export function todayUtc(nowMs: number = Date.now()): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

/** "Muhamad Ihsan" -> "MI", "Bea" -> "BE". */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? "?").slice(0, 2);
  return letters.toUpperCase();
}
