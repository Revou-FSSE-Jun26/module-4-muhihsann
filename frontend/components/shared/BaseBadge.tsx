import type { ReactNode } from "react";

import { cn } from "@/lib/cn";
import { badgeTone, type BadgeColor } from "@/lib/theme";

/**
 * Small coloured label (FE-05, design 6.5). It always carries text, so colour is never the
 * only signal (FE-13). An optional icon goes before the text and is hidden from screen readers.
 */
export default function BaseBadge({
  color = "gray",
  icon,
  children,
  className,
}: {
  color?: BadgeColor;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      data-color={color}
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] leading-4 font-semibold whitespace-nowrap",
        badgeTone[color],
        className,
      )}
    >
      {icon && (
        <span aria-hidden="true" className="inline-flex">
          {icon}
        </span>
      )}
      {children}
    </span>
  );
}
