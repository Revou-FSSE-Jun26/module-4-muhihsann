"use client";

/**
 * A trigger that opens a small menu (FE-05, FE-13). The caller renders the trigger with the
 * props it is given, so it can be a BaseButton, an IconButton, or a custom row.
 * - "absolute": the menu sits next to the trigger (sidebar menus).
 * - "fixed": the menu is portalled to <body> and placed under the trigger, so a scrolling
 *   container (the Kanban board) can't clip it. It closes when the page scrolls.
 * Escape or a press outside closes either kind.
 */
import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useDismiss } from "@/hooks/useDismiss";
import { cn } from "@/lib/cn";

export interface TriggerProps {
  "aria-haspopup": "true";
  "aria-expanded": boolean;
  "aria-controls": string;
  onClick: (event: MouseEvent<HTMLElement>) => void;
}

type Placement = "below" | "above";

export default function Dropdown({
  trigger,
  strategy = "absolute",
  placement = "below",
  width = "stretch",
  children,
}: {
  trigger: (props: TriggerProps) => ReactNode;
  strategy?: "absolute" | "fixed";
  placement?: Placement;
  /** "stretch" matches the trigger's container; a number is a fixed width in px, right-aligned. */
  width?: "stretch" | number;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const close = () => setOpen(false);
  useDismiss([wrapper, panel], open, close);

  // A fixed menu closes when anything scrolls or the window resizes, instead of drifting.
  useEffect(() => {
    if (!open || strategy !== "fixed") return;
    const onScroll = () => setOpen(false);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [open, strategy]);

  function toggle(event: MouseEvent<HTMLElement>) {
    if (!open && strategy === "fixed") {
      // Place the menu under the trigger, kept inside the window.
      const rect = event.currentTarget.getBoundingClientRect();
      const menuWidth = typeof width === "number" ? width : rect.width;
      const left = Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8));
      setPosition({ top: rect.bottom + 6, left });
    }
    setOpen((v) => !v);
  }

  const panelClasses = "z-50 rounded-2xl border border-line bg-panel p-1.5 shadow-xl animate-modal-in";
  const menu =
    strategy === "fixed" ? (
      position &&
      createPortal(
        <div
          ref={panel}
          id={menuId}
          className={cn("fixed", panelClasses)}
          style={{ top: position.top, left: position.left, width: typeof width === "number" ? width : undefined }}
        >
          {children(close)}
        </div>,
        document.body,
      )
    ) : (
      <div
        ref={panel}
        id={menuId}
        className={cn(
          "absolute min-w-48",
          panelClasses,
          width === "stretch" ? "inset-x-0" : "right-0",
          placement === "above" ? "bottom-[calc(100%+8px)]" : "top-[calc(100%+6px)]",
        )}
        style={typeof width === "number" ? { width } : undefined}
      >
        {children(close)}
      </div>
    );

  return (
    <div ref={wrapper} className="relative">
      {trigger({
        "aria-haspopup": "true",
        "aria-expanded": open,
        "aria-controls": menuId,
        onClick: toggle,
      })}
      {open && menu}
    </div>
  );
}
