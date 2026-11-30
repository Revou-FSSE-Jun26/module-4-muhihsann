import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * A tile that opens something (FE-05): a note, a company. Stacks its content and wraps text,
 * which BaseButton (one centred line) is not meant for. Only transform animates (FE-18).
 */
export default function TileButton({
  children,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { children: ReactNode }) {
  return (
    <button
      type="button"
      className={cn(
        "flex h-full w-full flex-col gap-2 rounded-2xl border border-line bg-card p-4 text-left",
        "transition-transform duration-200 ease-out-soft hover:-translate-y-0.5 hover:bg-panel",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
