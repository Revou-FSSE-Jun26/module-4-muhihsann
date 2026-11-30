"use client";

/**
 * Card drag-and-drop (task 19.4, FE-09, FE-18, design 6.4 and 6.10). Native HTML5 drag events,
 * no library.
 * - Drag: the browser's drag image is replaced by a transparent pixel, and a tilted ghost copy
 *   follows the pointer. A dashed placeholder shows where the card will land; the other cards
 *   slide out of its way (FLIP), and the target column is tinted.
 * - Drop: the board updates at once (optimistic) with the midpoint order (DB-03), then
 *   PATCH /api/cards/<id>/position saves it and applies any renumbered orders (DB-04).
 * - Failure: the card flies back to where it was and shakes once; the error becomes a toast.
 * The drop index is computed from offsetTop (layout), not getBoundingClientRect(), so it
 * doesn't jump while cards are mid-animation.
 */
import { useCallback, useEffect, useRef, useState, type DragEvent, type RefObject } from "react";
import { CARD_SELECTOR, shake, useFlip, type FlipFrom } from "@/hooks/useFlip";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { apiClient } from "@/lib/apiClient";
import { applyMoveResult, moveCard } from "@/lib/board";
import { orderAtIndex } from "@/lib/ordering";
import type { Card, ColumnWithCards, MoveResult } from "@/types";

export interface DragState {
  cardId: string;
  fromColumnId: string;
  fromIndex: number;
  overColumnId: string;
  /** Index among the target column's cards, not counting the dragged card. */
  overIndex: number;
  height: number;
}

export interface GhostState {
  card: Card;
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
}

const GHOST_TILT = "rotate(4deg) scale(1.03)";

// A 1x1 transparent GIF, created once in the browser, so the native drag image never shows.
let transparentPixel: HTMLImageElement | null = null;
function dragImage(): HTMLImageElement | null {
  if (typeof Image === "undefined") return null;
  if (!transparentPixel) {
    transparentPixel = new Image();
    transparentPixel.src = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
  }
  return transparentPixel;
}

/** How many of the list's visible cards sit above the pointer. */
function dropIndex(list: HTMLElement, clientY: number): number {
  const y = clientY - list.getBoundingClientRect().top + list.scrollTop;
  let index = 0;
  list.querySelectorAll<HTMLElement>(`:scope > ${CARD_SELECTOR}:not([data-dragging])`).forEach((card) => {
    if (card.offsetTop + card.offsetHeight / 2 < y) index++;
  });
  return index;
}

export function useDragAndDrop(
  initialColumns: ColumnWithCards[],
  { rootRef, enabled }: { rootRef: RefObject<HTMLElement | null>; enabled: boolean },
) {
  const { handleError } = useErrorHandler();
  const flip = useFlip(rootRef);
  const [columns, setColumns] = useState(initialColumns);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [ghost, setGhost] = useState<GhostState | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  // Event handlers read these, so they never see a stale render.
  const columnsRef = useRef(columns);
  const dragRef = useRef<DragState | null>(null);
  const ghostRef = useRef<GhostState | null>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const ghostEl = useRef<HTMLElement | null>(null);
  useEffect(() => {
    columnsRef.current = columns;
  });

  const placeGhost = useCallback(() => {
    const el = ghostEl.current;
    const g = ghostRef.current;
    if (!el || !g) return;
    el.style.transform = `translate(${pointer.current.x - g.offsetX}px, ${pointer.current.y - g.offsetY}px)`;
  }, []);

  /** Ref callback for the ghost element: positions it as soon as it mounts. */
  const ghostRefCallback = useCallback(
    (el: HTMLElement | null) => {
      ghostEl.current = el;
      placeGhost();
    },
    [placeGhost],
  );

  // While dragging, the ghost follows the pointer. dragover reports the pointer on every
  // browser (the `drag` event reports 0,0 in Firefox).
  useEffect(() => {
    if (!drag) return;
    function onDragOver(event: globalThis.DragEvent) {
      pointer.current = { x: event.clientX, y: event.clientY };
      placeGhost();
    }
    document.addEventListener("dragover", onDragOver);
    return () => document.removeEventListener("dragover", onDragOver);
  }, [drag, placeGhost]);

  /** Where the ghost is now, so the card can settle out of it. */
  function ghostOrigin(cardId: string): Map<string, FlipFrom> {
    const g = ghostRef.current;
    if (!g) return new Map();
    return new Map([
      [cardId, { left: pointer.current.x - g.offsetX, top: pointer.current.y - g.offsetY, transform: GHOST_TILT }],
    ]);
  }

  function clear() {
    dragRef.current = null;
    ghostRef.current = null;
    setDrag(null);
    setGhost(null);
  }

  async function finish(dropped: boolean) {
    const d = dragRef.current;
    if (!d) return;
    const from = ghostOrigin(d.cardId);
    const noMove = d.overColumnId === d.fromColumnId && d.overIndex === d.fromIndex;

    if (!dropped || noMove) {
      flip.capture({ from, duration: 220 });
      clear();
      return;
    }

    const board = columnsRef.current;
    const card = board.flatMap((c) => c.cards).find((c) => c.id === d.cardId);
    const target = board.find((c) => c.id === d.overColumnId);
    if (!card || !target) {
      clear();
      return;
    }
    const siblings = target.cards.filter((c) => c.id !== card.id).map((c) => c.order);
    const order = orderAtIndex(siblings, d.overIndex);

    flip.capture({ from, duration: 220 });
    setColumns(moveCard(board, card.id, target.id, order));
    clear();
    await save(card, target.id, order);
  }

  /** PATCH the new position; on failure fly the card back to its old place and shake it (R8.5). */
  async function save(card: Card, columnId: string, order: number): Promise<boolean> {
    setSavingId(card.id);
    try {
      const result = await apiClient<MoveResult>(`/api/cards/${card.id}/position`, {
        method: "PATCH",
        body: { column_id: columnId, order },
      });
      setColumns((current) => applyMoveResult(current, result));
      return true;
    } catch (error) {
      flip.capture({ duration: 560, afterIds: [card.id], after: shake });
      setColumns((current) => moveCard(current, card.id, card.column_id, card.order));
      handleError(error);
      return false;
    } finally {
      setSavingId(null);
    }
  }

  /**
   * Move a card to the end of another column without dragging: the keyboard path in
   * CardDetailModal (FE-13). The card flies to its new column (R33.3).
   */
  async function moveTo(cardId: string, columnId: string): Promise<boolean> {
    const board = columnsRef.current;
    const card = board.flatMap((c) => c.cards).find((c) => c.id === cardId);
    const target = board.find((c) => c.id === columnId);
    if (!card || !target || card.column_id === columnId) return false;
    const order = orderAtIndex(
      target.cards.map((c) => c.order),
      target.cards.length,
    );
    flip.capture({ duration: 560 });
    setColumns(moveCard(board, card.id, target.id, order));
    return save(card, target.id, order);
  }

  function cardHandlers(card: Card, columnId: string, index: number) {
    if (!enabled) return { draggable: false };
    return {
      draggable: true,
      onDragStart(event: DragEvent<HTMLElement>) {
        const node = event.currentTarget;
        const rect = node.getBoundingClientRect();
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", card.id); // Firefox won't start a drag without data
        const image = dragImage();
        if (image) event.dataTransfer.setDragImage(image, 0, 0);
        pointer.current = { x: event.clientX, y: event.clientY };
        const state: DragState = {
          cardId: card.id,
          fromColumnId: columnId,
          fromIndex: index,
          overColumnId: columnId,
          overIndex: index,
          height: rect.height,
        };
        const g: GhostState = {
          card,
          width: rect.width,
          height: rect.height,
          offsetX: event.clientX - rect.left,
          offsetY: event.clientY - rect.top,
        };
        dragRef.current = state;
        ghostRef.current = g;
        // Changing the DOM inside dragstart cancels the drag in Chrome, so wait one frame.
        requestAnimationFrame(() => {
          if (dragRef.current?.cardId !== card.id) return;
          setGhost(g);
          setDrag(state);
        });
      },
      onDragEnd() {
        // After a drop, finish() already ran and cleared the drag; this handles a cancel.
        void finish(false);
      },
    };
  }

  function columnHandlers(columnId: string) {
    return {
      onDragOver(event: DragEvent<HTMLElement>) {
        const d = dragRef.current;
        if (!d) return; // not a card drag (a file, some text)
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        const list = event.currentTarget.querySelector<HTMLElement>("[data-card-list]");
        const index = list ? dropIndex(list, event.clientY) : 0;
        if (d.overColumnId === columnId && d.overIndex === index) return;
        const next = { ...d, overColumnId: columnId, overIndex: index };
        dragRef.current = next;
        flip.capture({ duration: 240 });
        setDrag(next);
      },
      onDrop(event: DragEvent<HTMLElement>) {
        if (!dragRef.current) return;
        event.preventDefault();
        void finish(true);
      },
    };
  }

  return {
    columns,
    setColumns,
    drag,
    ghost,
    ghostRef: ghostRefCallback,
    savingId,
    flip,
    moveTo,
    cardHandlers,
    columnHandlers,
  };
}
