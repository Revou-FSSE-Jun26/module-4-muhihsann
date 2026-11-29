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
