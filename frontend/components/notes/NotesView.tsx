"use client";

/**
 * Notes (task 56, R26.4): pick a board, read its notes, write or edit them. Every member can
 * write; the author and Admins can edit or delete (FE-20).
 */
import { NotebookPen, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import NoteForm from "@/components/notes/NoteForm";
import BaseButton from "@/components/shared/BaseButton";
import SelectField from "@/components/shared/SelectField";
import IconTile from "@/components/shared/IconTile";
import TileButton from "@/components/shared/TileButton";
import { useAuth } from "@/context/AuthContext";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { apiClient } from "@/lib/apiClient";
import { formatShortDate } from "@/lib/format";
import { can } from "@/lib/permissions";
import type { Board, Note } from "@/types";

export default function NotesView({ boards }: { boards: Board[] }) {
  const { user } = useAuth();
  const { handleError } = useErrorHandler();
  const [boardId, setBoardId] = useState(boards[0]?.id ?? "");
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [editing, setEditing] = useState<Note | "new" | null>(null);
  const board = boards.find((b) => b.id === boardId);

  useEffect(() => {
    if (!boardId) return;
    let active = true;
    apiClient<Note[]>(`/api/boards/${boardId}/notes`)
      .then((list) => active && setNotes(list))
      .catch((error) => {
        if (!active) return;
        setNotes([]);
        handleError(error);
      });
    return () => {
      active = false;
    };
  }, [boardId, handleError]);

  if (boards.length === 0) {
    return <p className="text-sm text-ink-500">Notes belong to a board. Create a board first.</p>;
  }

  const canEdit = (note: Note) => note.author.id === user?.id || can(board?.my_role, "note.manageOthers");

  return (
    <div>
      <div className="flex flex-wrap items-end gap-3">
        <SelectField
          label="Board"
          className="w-full sm:w-72"
          value={boardId}
          onChange={(e) => {
            setNotes(null);
            setBoardId(e.target.value);
          }}
          options={boards.map((b) => ({ value: b.id, label: b.name }))}
        />
        {can(board?.my_role, "note.create") && (
          <BaseButton onClick={() => setEditing("new")} className="sm:mb-px">
            <Plus aria-hidden="true" size={16} strokeWidth={1.75} />
            New note
          </BaseButton>
        )}
      </div>

      {notes === null ? (
        <p className="mt-6 text-sm text-ink-500">Loading notes…</p>
      ) : notes.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-line px-6 py-12 text-center">
          <IconTile className="mx-auto">
            <NotebookPen size={18} strokeWidth={1.75} />
          </IconTile>
          <p className="mt-4 text-base font-bold">No notes on this board yet</p>
          <p className="mt-1 text-sm text-ink-500">Keep decisions, checklists, and links next to the work.</p>
        </div>
      ) : (
        <ul className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3">
          {notes.map((note) => (
            <li key={note.id}>
              <TileButton onClick={() => setEditing(note)}>
                <span className="text-[15px] font-bold text-ink-900">{note.title}</span>
                <span className="line-clamp-4 text-sm whitespace-pre-line text-ink-700">{note.content}</span>
                <span className="mt-auto text-xs text-ink-500">
                  {note.author.name} · {formatShortDate(note.updated_at)}
                </span>
              </TileButton>
            </li>
          ))}
        </ul>
      )}

      {editing && board && (
        <NoteForm
          boardId={board.id}
          note={editing === "new" ? undefined : editing}
          canEdit={editing === "new" || canEdit(editing)}
          onClose={() => setEditing(null)}
          onSaved={(saved) =>
            setNotes((list) => {
              const rest = (list ?? []).filter((n) => n.id !== saved.id);
              return [saved, ...rest];
            })
          }
          onDeleted={(id) => setNotes((list) => (list ?? []).filter((n) => n.id !== id))}
        />
      )}
    </div>
  );
}
