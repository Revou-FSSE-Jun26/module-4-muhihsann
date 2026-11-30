"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/cn";

const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

type ModalSize = "md" | "lg";

const widths: Record<ModalSize, string> = {
  md: "sm:max-w-lg",
  lg: "sm:max-w-3xl",
};

const noSubscribe = () => () => {};

// Open modals, newest last. Only the top one answers Escape and Tab, so a confirm dialog opened
// over a form closes alone.
const openStack: symbol[] = [];

/** False during server rendering and hydration, true after; portals need `document`. */
function useIsClient(): boolean {
  return useSyncExternalStore(noSubscribe, () => true, () => false);
}

/**
 * The shell for every form and dialog (FE-06, design 6.5, R18.4).
 * - Renders in a portal on top of the page, with `role="dialog"`, `aria-modal`, and a labelled title.
 * - Escape and a click on the backdrop close it. Tab and Shift+Tab stay inside it.
 * - Focus moves to the element marked `data-autofocus`, else the first field, else the close
 *   button. When the modal closes, focus goes back to whatever opened it.
 * - Full screen on phones, a centred card from the `sm` breakpoint up.
 */
export default function BaseModal({
  open,
  onClose,
  title,
  description,
  footer,
  size = "md",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  footer?: ReactNode;
  size?: ModalSize;
  children: ReactNode;
}) {
  const isClient = useIsClient();
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);

  // Keep the latest onClose without re-running the focus effect when the parent re-renders.
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open || !isClient) return;
    const panel = panelRef.current;
    if (!panel) return;

    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const target =
      panel.querySelector<HTMLElement>("[data-autofocus]") ??
      bodyRef.current?.querySelector<HTMLElement>(FOCUSABLE) ??
      closeRef.current ??
      panel;
    target.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const me = Symbol("modal");
    openStack.push(me);

    function onKeyDown(event: KeyboardEvent) {
      if (openStack[openStack.length - 1] !== me) return;
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) {
        event.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !panel.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !panel.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      openStack.splice(openStack.indexOf(me), 1);
      if (openStack.length === 0) document.body.style.overflow = previousOverflow;
      if (opener?.isConnected) opener.focus();
    };
  }, [open, isClient]);

  if (!open || !isClient) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-stretch justify-center bg-ink-900/40 backdrop-blur-[2px] animate-fade-in sm:items-center sm:p-4"
      onMouseDown={(event) => {
        // mousedown, not click: dragging a text selection out of a field must not close the modal
        if (event.target === event.currentTarget) onCloseRef.current();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={cn(
          "flex h-dvh w-full flex-col bg-panel shadow-xl animate-modal-in focus:outline-none",
          "sm:h-auto sm:max-h-[calc(100dvh-2rem)] sm:rounded-2xl",
          widths[size],
        )}
      >
        <header className="flex items-start gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="truncate text-lg font-bold tracking-tight">
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className="mt-0.5 text-sm text-ink-500">
                {description}
              </p>
            )}
          </div>
          <button
            ref={closeRef}
            type="button"
            aria-label="Close"
            onClick={() => onCloseRef.current()}
            className="-mr-1 grid size-8 shrink-0 place-items-center rounded-lg text-ink-500 hover:bg-surface hover:text-ink-900"
          >
            <X aria-hidden="true" size={18} strokeWidth={1.75} />
          </button>
        </header>
        <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {children}
        </div>
        {footer && <footer className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}
