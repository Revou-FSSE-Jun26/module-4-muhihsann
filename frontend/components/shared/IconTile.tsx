import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

type IconTileSize = "sm" | "md";

const sizes: Record<IconTileSize, string> = {
  sm: "size-8 rounded-[10px]",
  md: "size-10 rounded-xl",
};

/**
 * The dark, brand-ringed tile from reference screenshot 1 (FE-19). The icon inside is
 * decorative, so the tile is hidden from screen readers; put the meaning in nearby text.
 */
export default function IconTile({
  children,
  size = "md",
  className,
}: {
  children: ReactNode;
  size?: IconTileSize;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-grid shrink-0 place-items-center bg-linear-to-b from-zinc-700 to-zinc-950 text-white",
        "shadow-md ring-2 ring-brand-400 ring-offset-2 ring-offset-panel",
        sizes[size],
        className,
      )}
    >
      {children}
    </span>
  );
}
