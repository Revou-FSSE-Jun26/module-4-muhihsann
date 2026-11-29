import type { ButtonHTMLAttributes, Ref } from "react";
import { cn } from "@/lib/cn";

type IconButtonVariant = "ghost" | "boxed";
type IconButtonSize = "sm" | "md";

const variants: Record<IconButtonVariant, string> = {
  ghost: "text-ink-700 hover:bg-panel",
  boxed: "border border-line bg-panel text-ink-700 hover:bg-surface",
};

const sizes: Record<IconButtonSize, string> = {
  sm: "size-7 rounded-lg",
  md: "size-9 rounded-[11px]",
};

/** The same look for an icon-only link (for example Help in the top bar). */
export function iconButtonClasses(variant: IconButtonVariant = "ghost", size: IconButtonSize = "md"): string {
  return cn(
    "relative inline-grid shrink-0 place-items-center transition-transform duration-150 ease-out-soft hover:-translate-y-px",
    "disabled:pointer-events-none disabled:opacity-60",
    variants[variant],
    sizes[size],
  );
}

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label"> {
  /** Required: an icon-only control needs a name for screen readers (FE-13). */
  label: string;
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  ref?: Ref<HTMLButtonElement>;
}

/**
 * Icon-only button (FE-05, FE-13, design 6.5): the bell, the menu button, close and add
 * buttons. `label` becomes the accessible name. Only transform animates (FE-18).
 */
export default function IconButton({
  label,
  variant = "ghost",
  size = "md",
  type = "button",
  className,
  children,
  ref,
  ...rest
}: IconButtonProps) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      className={cn(iconButtonClasses(variant, size), className)}
      {...rest}
    >
      {children}
    </button>
  );
}
