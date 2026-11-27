/**
 * Fixed status colours (FE-17, design 6.9). They stay the same whatever the brand colour, so
 * pink always means Pending and green always means Completed. Each value is a set of Tailwind
 * classes, written out in full so Tailwind can find them when it scans the source.
 */
import type { ColumnColor, Priority } from "@/types";

export const columnTone: Record<ColumnColor, string> = {
  gray: "bg-zinc-100 text-zinc-800",
  pink: "bg-red-100 text-red-700",
  green: "bg-green-100 text-green-800",
  peach: "bg-orange-100 text-orange-700",
  blue: "bg-sky-100 text-sky-800",
  violet: "bg-brand-100 text-brand-700",
};

export const priorityTone: Record<Priority, string> = {
  low: "bg-green-100 text-green-700",
  medium: "bg-amber-100 text-amber-700",
  high: "bg-brand-100 text-brand-600",
  urgent: "bg-red-100 text-red-700",
};

export const priorityLabel: Record<Priority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};
