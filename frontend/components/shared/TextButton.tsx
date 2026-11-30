import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * A button that looks like the text around it (FE-05, FE-13): a card's title, which keyboard
 * users Tab to and press Enter on to open the card. The focus ring comes from :focus-visible.
 */
export default function TextButton({
  children,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { children: ReactNode }) {
  return (
    <button type="button" className={cn("rounded-md text-left hover:text-brand-700", className)} {...rest}>
      {children}
    </button>
  );
}
