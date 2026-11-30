"use client";

import { createPortal } from "react-dom";
import CardItem from "@/components/cards/CardItem";
import type { GhostState } from "@/hooks/useDragAndDrop";

/**
 * The tilted copy of a card that follows the pointer while dragging (R33.2). Portalled to
 * <body> so no transformed parent shifts it. useDragAndDrop moves it with a transform.
 */
export default function DragGhost({
  ghost,
  today,
  refCallback,
}: {
  ghost: GhostState;
  today: string;
  refCallback: (el: HTMLElement | null) => void;
}) {
  return createPortal(
    <div
      ref={refCallback}
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-[70] will-change-transform"
      style={{ width: ghost.width }}
    >
      <CardItem card={ghost.card} today={today} lifted />
    </div>,
    document.body,
  );
}
