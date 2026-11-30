"use client";

/**
 * The Kanban board (tasks 23, 51, R5, R6, R8, R14, R19.7, R31, R33). The page fetched the board
 * on the server; from here the board lives in client state so drags and edits show at once.
 */
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import AddCardForm from "@/components/cards/AddCardForm";
import CardDetailModal from "@/components/cards/CardDetailModal";
import DragGhost from "@/components/cards/DragGhost";
import BoardToolbar from "@/components/boards/BoardToolbar";
import BoardViewTabs, { type BoardView } from "@/components/boards/BoardViewTabs";
import TimelineView from "@/components/boards/TimelineView";
import MonthCalendar from "@/components/calendar/MonthCalendar";
import ColumnMenu from "@/components/boards/ColumnMenu";
import ColumnNameForm from "@/components/boards/ColumnNameForm";
import KanbanColumn from "@/components/boards/KanbanColumn";
import BaseButton from "@/components/shared/BaseButton";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import { useShell } from "@/context/ShellContext";
import { useDebounce } from "@/hooks/useDebounce";
import { useDragAndDrop } from "@/hooks/useDragAndDrop";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { COLUMN_SELECTOR } from "@/hooks/useFlip";
import { apiClient } from "@/lib/apiClient";
import { addCard, findCard, isFiltering, matches, removeCard, replaceCard } from "@/lib/board";
import { todayUtc } from "@/lib/format";
import { rememberBoard } from "@/lib/lastBoard";
import { orderAtIndex } from "@/lib/ordering";
import { can } from "@/lib/permissions";
import { showSuccess } from "@/lib/toast";
import type { BoardDetail, Card, Column, ColumnColor, ColumnWithCards, Member, Priority } from "@/types";

const byOrder = <T extends { order: number }>(a: T, b: T) => a.order - b.order;

export default function KanbanBoard({
  board,
  members,
  openAddCardOnLoad,
  initialView = "kanban",
}: {
  board: BoardDetail;
  members: Member[];
  openAddCardOnLoad: boolean;
  /** From ?view= in the URL, so a reload keeps the tab (design 6.11). */
  initialView?: BoardView;
}) {
  const router = useRouter();
  const { handleError } = useErrorHandler();
  const { setActiveBoard } = useShell();
  const role = board.my_role;
  const rootRef = useRef<HTMLDivElement>(null);
  const today = todayUtc();

  const [view, setView] = useState<BoardView>(initialView);
  const [query, setQuery] = useState("");
  const debounced = useDebounce(query, 300);
  const [priorities, setPriorities] = useState<ReadonlySet<Priority>>(new Set());
  const filter = useMemo(() => ({ query: debounced, priorities }), [debounced, priorities]);
  const filtering = isFiltering(filter);

  const dnd = useDragAndDrop(board.columns, { rootRef, enabled: !filtering && can(role, "card.move") });
  const { columns, setColumns, flip } = dnd;

  const [addCardIn, setAddCardIn] = useState<string | null>(() =>
    openAddCardOnLoad ? (board.columns[0]?.id ?? null) : null,
  );
  const [enteringIds, setEnteringIds] = useState<ReadonlySet<string>>(new Set());
  const [columnForm, setColumnForm] = useState<{ column?: Column } | null>(null);
  const [deleting, setDeleting] = useState<ColumnWithCards | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [openCardId, setOpenCardId] = useState<string | null>(null);
  const openCard = openCardId ? findCard(columns, openCardId) : undefined;

  // Let the top bar show this board's members and add cards to it (R32.3).
  const firstColumnId = columns[0]?.id ?? null;
  useEffect(() => {
    setActiveBoard({ id: board.id, members, openAddCard: () => firstColumnId && setAddCardIn(firstColumnId) });
    return () => setActiveBoard(null);
  }, [board.id, members, firstColumnId, setActiveBoard]);

  // The sidebar's Task link opens the board used last (design 6.8).
  useEffect(() => rememberBoard(board.id), [board.id]);

  // Opened from Create Task on another page (?new=card): drop the flag from the URL.
  useEffect(() => {
    if (openAddCardOnLoad) router.replace(`/boards/${board.id}`, { scroll: false });
  }, [openAddCardOnLoad, board.id, router]);

  const visible = useMemo(
    () => new Map(columns.map((c) => [c.id, filtering ? c.cards.filter((card) => matches(card, filter)) : c.cards])),
    [columns, filter, filtering],
  );
  const matchCount = [...visible.values()].reduce((n, cards) => n + cards.length, 0);

  function onCardCreated(card: Card) {
    setColumns((current) => addCard(current, card));
    setEnteringIds((ids) => new Set(ids).add(card.id));
    router.refresh(); // stats and Recent Activities
  }

  function onColumnSaved(saved: Column) {
    setColumns((current) =>
      current.some((c) => c.id === saved.id)
        ? current.map((c) => (c.id === saved.id ? { ...c, ...saved } : c))
        : [...current, { ...saved, cards: [] }].sort(byOrder),
    );
  }

  async function changeColor(column: ColumnWithCards, color: ColumnColor) {
    if (color === column.color) return;
    setColumns((current) => current.map((c) => (c.id === column.id ? { ...c, color } : c)));
    try {
      await apiClient<Column>(`/api/columns/${column.id}`, { method: "PATCH", body: { color } });
    } catch (error) {
      setColumns((current) => current.map((c) => (c.id === column.id ? { ...c, color: column.color } : c)));
      handleError(error);
    }
  }

  async function moveColumn(column: ColumnWithCards, direction: -1 | 1) {
    const index = columns.findIndex((c) => c.id === column.id);
    const others = columns.filter((c) => c.id !== column.id).map((c) => c.order);
    const order = orderAtIndex(others, index + direction);
    flip.capture({ selector: COLUMN_SELECTOR, duration: 280 });
    setColumns((current) => current.map((c) => (c.id === column.id ? { ...c, order } : c)).sort(byOrder));
    try {
      await apiClient<Column[]>(`/api/boards/${board.id}/columns/reorder`, {
        method: "PATCH",
        body: { columns: [{ id: column.id, order }] },
      });
    } catch (error) {
      flip.capture({ selector: COLUMN_SELECTOR, duration: 280 });
      setColumns((current) => current.map((c) => (c.id === column.id ? { ...c, order: column.order } : c)).sort(byOrder));
      handleError(error);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await apiClient(`/api/columns/${deleting.id}`, { method: "DELETE" });
      flip.capture({ selector: COLUMN_SELECTOR, duration: 280 });
      setColumns((current) => current.filter((c) => c.id !== deleting.id));
      showSuccess(`Column "${deleting.name}" deleted`);
      setDeleting(null);
      router.refresh();
    } catch (error) {
      handleError(error);
    } finally {
      setDeleteBusy(false);
    }
  }

  const canCreateCard = can(role, "card.create");
  const canManageColumns = can(role, "column.manage");

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <BoardViewTabs
          view={view}
          onChange={(next) => {
            setView(next);
            router.replace(next === "kanban" ? `/boards/${board.id}` : `/boards/${board.id}?view=${next}`, { scroll: false });
          }}
        />
        {view !== "calendar" && (
        <BoardToolbar
          query={query}
          onQuery={setQuery}
          priorities={priorities}
          onTogglePriority={(p) =>
            setPriorities((current) => {
              const next = new Set(current);
              if (next.has(p)) next.delete(p);
              else next.add(p);
              return next;
            })
          }
          onClearPriorities={() => setPriorities(new Set())}
          canCreate={canCreateCard && columns.length > 0}
          onNewCard={() => setAddCardIn(columns[0]?.id ?? null)}
        />
        )}
      </div>

      {filtering && view !== "calendar" && (
        <p role="status" className="mt-3 text-xs text-ink-500">
          {matchCount === 0 ? (
            <span className="font-semibold text-ink-900">No cards match. </span>
          ) : (
            `${matchCount} ${matchCount === 1 ? "card matches" : "cards match"}. `
          )}
          Clear the search and filter to move cards.
        </p>
      )}

      {view === "timeline" && (
        <div className="mt-4">
          <TimelineView columns={columns} visible={visible} today={today} onOpenCard={(c) => setOpenCardId(c.id)} />
        </div>
      )}

      {view === "calendar" && (
        <div className="mt-4">
          <MonthCalendar boardId={board.id} />
        </div>
      )}

      <div ref={rootRef} hidden={view !== "kanban"} className="relative -mx-1 mt-4 flex gap-3 overflow-x-auto px-1 pb-3">
        {columns.map((column, index) => (
          <KanbanColumn
            key={column.id}
            column={column}
            cards={visible.get(column.id) ?? column.cards}
            today={today}
            draggingId={dnd.drag?.cardId ?? null}
            placeholder={
              dnd.drag && dnd.drag.overColumnId === column.id ? { index: dnd.drag.overIndex, height: dnd.drag.height } : null
            }
            isOver={dnd.drag?.overColumnId === column.id}
            savingId={dnd.savingId}
            enteringIds={enteringIds}
            canCreate={canCreateCard}
            onNewCard={() => setAddCardIn(column.id)}
            onOpenCard={(c) => setOpenCardId(c.id)}
            cardDragProps={(card, i) => dnd.cardHandlers(card, column.id, i)}
            dropProps={dnd.columnHandlers(column.id)}
            menu={
              canManageColumns && (
                <ColumnMenu
                  name={column.name}
                  color={column.color}
                  canMoveLeft={index > 0}
                  canMoveRight={index < columns.length - 1}
                  onRename={() => setColumnForm({ column })}
                  onColor={(color) => void changeColor(column, color)}
                  onMove={(direction) => void moveColumn(column, direction)}
                  onDelete={() => setDeleting(column)}
                />
              )
            }
          />
        ))}

        {canManageColumns && (
          <div className="w-72 shrink-0 p-1.5">
            <BaseButton variant="dashed" size="md" className="w-full" onClick={() => setColumnForm({})}>
              <Plus aria-hidden="true" size={16} strokeWidth={1.75} />
              Add column
            </BaseButton>
          </div>
        )}

        {columns.length === 0 && !canManageColumns && (
          <p className="py-10 text-sm text-ink-500">This board has no columns yet. An Admin can add them.</p>
        )}
      </div>

      {dnd.ghost && <DragGhost ghost={dnd.ghost} today={today} refCallback={dnd.ghostRef} />}

      {addCardIn && (
        <AddCardForm
          key={addCardIn}
          open
          columns={columns}
          members={members}
          defaultColumnId={addCardIn}
          onClose={() => setAddCardIn(null)}
          onCreated={onCardCreated}
        />
      )}

      {openCard && (
        <CardDetailModal
          key={openCard.id}
          card={openCard}
          columns={columns}
          members={members}
          role={role}
          today={today}
          onClose={() => setOpenCardId(null)}
          onMove={(columnId) => dnd.moveTo(openCard.id, columnId)}
          onUpdated={(saved) => {
            setColumns((current) => replaceCard(current, saved));
            router.refresh(); // pending count and activity
          }}
          onDeleted={(id) => {
            setOpenCardId(null);
            setColumns((current) => removeCard(current, id));
            router.refresh();
          }}
          onCommentCountChange={(delta) =>
            setColumns((current) =>
              replaceCard(current, { ...openCard, comment_count: Math.max(0, openCard.comment_count + delta) }),
            )
          }
          onTimeLogged={() => router.refresh()}
        />
      )}

      {columnForm && (
        <ColumnNameForm boardId={board.id} column={columnForm.column} onClose={() => setColumnForm(null)} onSaved={onColumnSaved} />
      )}

      <ConfirmDialog
        open={deleting !== null}
        title="Delete column?"
        confirmLabel="Delete column"
        loading={deleteBusy}
        onConfirm={() => void confirmDelete()}
        onClose={() => setDeleting(null)}
      >
        {deleting && (
          <p>
            <b>{deleting.name}</b> and its {deleting.cards.length} {deleting.cards.length === 1 ? "card" : "cards"} will be
            deleted.
          </p>
        )}
      </ConfirmDialog>
    </div>
  );
}
