"use client";

import { useEffect, useRef, type RefObject } from "react";

type Refs = RefObject<HTMLElement | null> | ReadonlyArray<RefObject<HTMLElement | null>>;

/**
 * Closes a menu or popover on Escape or on a press outside it (FE-13). Pass several refs when
 * the menu is rendered in a portal, so a press on the trigger or on the menu both count as inside.
 */
export function useDismiss(refs: Refs, open: boolean, onClose: () => void): void {
  const onCloseRef = useRef(onClose);
  const refsRef = useRef(refs);
  useEffect(() => {
    onCloseRef.current = onClose;
    refsRef.current = refs;
  });

  useEffect(() => {
    if (!open) return;
    function inside(target: Node): boolean {
      const list = Array.isArray(refsRef.current) ? refsRef.current : [refsRef.current as RefObject<HTMLElement | null>];
      return list.some((ref) => ref.current?.contains(target));
    }
    function onPointerDown(event: PointerEvent) {
      if (!inside(event.target as Node)) onCloseRef.current();
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onCloseRef.current();
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);
}
