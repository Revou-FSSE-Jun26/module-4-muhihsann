/**
 * "just now", "5m ago", "3h ago", "2d ago", then a date. Only call this in UI that renders after
 * a user action (an opened menu), never in the first server render: the server's clock and the
 * browser's differ, which would cause a hydration mismatch.
 */
export function timeAgo(iso: string, nowMs: number = Date.now()): string {
  const seconds = Math.max(0, Math.round((nowMs - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
