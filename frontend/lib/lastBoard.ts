/**
 * The board opened most recently, for the sidebar's Task link (design 6.8). Stored in
 * localStorage under `revotask_last_board`. It's only a convenience: a stale or foreign id
 * falls back to the first board.
 */
export const LAST_BOARD_KEY = "revotask_last_board";
const EVENT = "revotask:last-board";

export function readLastBoard(): string | null {
  try {
    return window.localStorage.getItem(LAST_BOARD_KEY);
  } catch {
    return null; // storage blocked (private mode, policy)
  }
}

/** Called by the board page when it opens. */
export function rememberBoard(boardId: string): void {
  try {
    window.localStorage.setItem(LAST_BOARD_KEY, boardId);
    window.dispatchEvent(new Event(EVENT));
  } catch {
    // not worth surfacing: the link falls back to the first board
  }
}

/** For useSyncExternalStore: fires on changes in this tab and in other tabs. */
export function subscribeLastBoard(onChange: () => void): () => void {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Where the Task link goes: the last board if the user still has it, else the first, else /. */
export function taskHref(lastBoardId: string | null, boardIds: readonly string[]): string {
  if (lastBoardId && boardIds.includes(lastBoardId)) return `/boards/${lastBoardId}`;
  return boardIds.length > 0 ? `/boards/${boardIds[0]}` : "/";
}
