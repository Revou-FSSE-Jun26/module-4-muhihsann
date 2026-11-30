"use client";

/**
 * FLIP animation (First, Last, Invert, Play) for the board (FE-18, design 6.10).
 * 1. capture() records where elements are now, just before a state change.
 * 2. After React renders, each element that moved is drawn at its old place with a transform,
 *    then animated to its new place. Only `transform` animates.
 * Elements opt in with `data-flip-id`. A new capture cancels animations still running, so
 * quick successive moves start from where things are on screen, not where they were headed.
 */
import { useLayoutEffect, useRef, type RefObject } from "react";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

export const EASE = "cubic-bezier(.2,.8,.2,1)";

export interface FlipFrom {
  left: number;
  top: number;
  /** Extra transform at the start, e.g. the drag ghost's tilt, so the card settles out of it. */
  transform?: string;
}

interface CaptureOptions {
  /** Which elements to measure: cards and columns are captured separately (nested FLIP doubles up). */
  selector?: string;
  duration?: number;
  /** Starting points to use instead of the measured ones (a card coming out of the drag ghost). */
  from?: Map<string, FlipFrom>;
  /** Called on these ids when their animation ends (the shake after a failed move). */
  afterIds?: string[];
  after?: (element: HTMLElement) => void;
}

interface Pending extends CaptureOptions {
  rects: Map<string, FlipFrom>;
}

export const CARD_SELECTOR = "[data-card-id]";
export const COLUMN_SELECTOR = "[data-column-id]";

export function useFlip(root: RefObject<HTMLElement | null>) {
  const reduced = usePrefersReducedMotion();
  const pending = useRef<Pending | null>(null);
  const running = useRef(new WeakMap<Element, Animation>());

  function capture(options: CaptureOptions = {}) {
      const el = root.current;
      if (!el) return;
      const selector = options.selector ?? CARD_SELECTOR;
      const rects = new Map<string, FlipFrom>();
      el.querySelectorAll<HTMLElement>(selector).forEach((node) => {
        const id = node.dataset.flipId;
        if (!id) return;
        const rect = node.getBoundingClientRect();
        rects.set(id, { left: rect.left, top: rect.top });
      });
      options.from?.forEach((value, id) => rects.set(id, value));
      pending.current = { ...options, selector, rects };
  }

  // No dependency list: this checks after every render whether a capture is waiting.
  useLayoutEffect(() => {
    const job = pending.current;
    const el = root.current;
    if (!job || !el) return;
    pending.current = null;
    if (reduced) return;
    const after = new Set(job.afterIds ?? []);
    el.querySelectorAll<HTMLElement>(job.selector ?? CARD_SELECTOR).forEach((node) => {
      const id = node.dataset.flipId;
      if (!id || typeof node.animate !== "function") return;
      running.current.get(node)?.cancel();
      const old = job.rects.get(id);
      if (!old) return;
      const now = node.getBoundingClientRect();
      const dx = old.left - now.left;
      const dy = old.top - now.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && !old.transform) {
        if (after.has(id)) job.after?.(node);
        return;
      }
      const animation = node.animate(
        [{ transform: `translate(${dx}px, ${dy}px) ${old.transform ?? ""}`.trim() }, { transform: "none" }],
        { duration: job.duration ?? 240, easing: EASE },
      );
      running.current.set(node, animation);
      if (after.has(id)) animation.finished.then(() => job.after?.(node)).catch(() => {});
    });
  });

  return { capture, reduced };
}

/** One shake, for a card whose move was refused (R33.4). */
export function shake(element: HTMLElement): void {
  if (typeof element.animate !== "function") return;
  element.animate(
    [
      { transform: "translateX(0)" },
      { transform: "translateX(-6px)" },
      { transform: "translateX(6px)" },
      { transform: "translateX(-4px)" },
      { transform: "translateX(4px)" },
      { transform: "translateX(0)" },
    ],
    { duration: 400, easing: "ease-in-out" },
  );
}
