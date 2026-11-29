import { LoaderCircle } from "lucide-react";
import type { ButtonHTMLAttributes, Ref } from "react";

import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "destructive" | "dashed";
export type ButtonSize = "sm" | "md" | "lg" | "tile";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-brand-gradient text-white shadow-md shadow-brand-600/30 hover:-translate-y-px hover:shadow-lg",
  secondary: "border border-line bg-panel text-ink-700 hover:bg-surface",
  destructive: "bg-red-600 text-white shadow-md shadow-red-600/25 hover:-translate-y-px hover:bg-red-700",
  // "Add something here" placeholders: the New board tile, and later Add card and Add column.
  dashed: "border-[1.5px] border-dashed border-brand-300 bg-brand-50 text-brand-600 hover:-translate-y-0.5",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-8 rounded-[10px] px-3 text-xs",
  md: "h-9 rounded-[10px] px-3.5 text-sm",
  lg: "h-10 rounded-[10px] px-4 text-sm", // full-width form submits
  tile: "h-full min-h-26 w-full rounded-2xl px-4 text-sm", // fills a grid cell, like a board tile
};

export interface BaseButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Shows a spinner and disables the button until the action finishes. */
  loading?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

/**
 * The only button style in the app (FE-05, design 6.5). It is type="button" unless told
 * otherwise, so it never submits a form by accident. Only transform animates (FE-18), and the
 * focus ring comes from the global :focus-visible style (FE-13).
 */
export default function BaseButton({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  type = "button",
  className,
  children,
  ref,
  ...rest
}: BaseButtonProps) {
  return (
    <button
      ref={ref}
      type={type}
      data-variant={variant}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        // No radius here: each size sets its own, because cn() doesn't merge conflicting classes.
        "inline-flex items-center justify-center gap-1.5 font-semibold whitespace-nowrap",
        "transition-transform duration-150 ease-out-soft active:scale-[.98]",
        "disabled:pointer-events-none disabled:opacity-60",
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {loading && <LoaderCircle aria-hidden="true" size={16} strokeWidth={1.75} className="animate-spin" />}
      {children}
    </button>
  );
}
