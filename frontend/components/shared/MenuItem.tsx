import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Tone = "default" | "danger";

const base =
  "flex w-full gap-2 rounded-[9px] px-2.5 py-2 text-left text-sm transition-colors duration-150 hover:bg-surface";
const tones: Record<Tone, string> = {
  default: "text-ink-900",
  danger: "text-red-700",
};

interface CommonProps {
  icon?: ReactNode;
  tone?: Tone;
  /** Let the text wrap onto several lines (notifications) instead of truncating (menus). */
  wrap?: boolean;
  /** For a toggle row (a filter option): sets aria-pressed. Buttons only. */
  pressed?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * One row in a dropdown menu (FE-05, design 6.5): a link when given `href`, a button otherwise.
 * The icon is decorative; the text is the accessible name.
 */
export default function MenuItem(
  props: CommonProps & ({ href: string; onClick?: () => void } | { href?: undefined; onClick: () => void }),
) {
  const { icon, tone = "default", wrap = false, pressed, className, children } = props;
  const content = (
    <>
      {icon && (
        <span aria-hidden="true" className={cn("inline-flex shrink-0 text-ink-500", wrap && "mt-0.5")}>
          {icon}
        </span>
      )}
      <span className={cn("min-w-0 flex-1", wrap ? "break-words" : "truncate")}>{children}</span>
    </>
  );
  // cn() doesn't merge conflicting classes, so the alignment is set here and only here.
  const classes = cn(base, wrap ? "items-start" : "items-center", tones[tone], className);

  if (props.href !== undefined) {
    return (
      <Link href={props.href} onClick={props.onClick} className={classes}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" aria-pressed={pressed} onClick={props.onClick} className={classes}>
      {content}
    </button>
  );
}
