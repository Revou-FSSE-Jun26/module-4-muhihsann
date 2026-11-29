/**
 * Fixed status colours (FE-17, design 6.9). They stay the same whatever the brand colour, so
 * pink always means Pending and green always means Completed. Each value is a set of Tailwind
 * classes, written out in full so Tailwind can find them when it scans the source.
 */
import type { ColumnColor, Priority } from "@/types";

/** Column header pills. */
export const columnTone: Record<ColumnColor, string> = {
  gray: "bg-zinc-100 text-zinc-800",
  pink: "bg-red-100 text-red-700",
  green: "bg-green-100 text-green-800",
  peach: "bg-orange-100 text-orange-700",
  blue: "bg-sky-100 text-sky-800",
  violet: "bg-brand-100 text-brand-700",
};

/** BaseBadge colours. */
export type BadgeColor = "gray" | "blue" | "green" | "amber" | "red" | "brand";

export const badgeTone: Record<BadgeColor, string> = {
  gray: "bg-zinc-100 text-zinc-700",
  blue: "bg-sky-100 text-sky-800",
  green: "bg-green-100 text-green-700",
  amber: "bg-amber-100 text-amber-700",
  red: "bg-red-100 text-red-700",
  brand: "bg-brand-100 text-brand-700",
};

/** Priority badges (design 6.9): low green, medium amber, high brand, urgent red. */
export const priorityTone: Record<Priority, BadgeColor> = {
  low: "green",
  medium: "amber",
  high: "brand",
  urgent: "red",
};

export const priorityLabel: Record<Priority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};
