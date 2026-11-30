"use client";

/**
 * Write or edit a board note in BaseModal (task 56, R26.2, R26.3, FE-06, FE-07). The author and
 * the board's Admins can edit or delete a note; everyone else reads it.
 */
import { useState, type FormEvent } from "react";
import BaseButton from "@/components/shared/BaseButton";
import BaseModal from "@/components/shared/BaseModal";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import FormAlert from "@/components/shared/FormAlert";
import TextAreaField from "@/components/shared/TextAreaField";
import TextField from "@/components/shared/TextField";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { apiClient } from "@/lib/apiClient";
import { fieldError } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { showSuccess } from "@/lib/toast";
import type { Note } from "@/types";

const FORM_ID = "note-form";

export default function NoteForm({
  boardId,
  note,
  canEdit,
  onClose,
  onSaved,
  onDeleted,
}: {
  boardId: string;
  /** Omit to write a new note. */
  note?: Note;
  canEdit: boolean;
  onClose: () => void;
  onSaved: (note: Note) => void;
  onDeleted: (id: string) => void;
}) {
  const { handleError } = useErrorHandler();
  const [title, setTitle] = useState(note?.title ?? "");
  const [content, setContent] = useState(note?.content ?? "");
  const [errors, setErrors] = useState<{ title?: string; content?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const isNew = note === undefined;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const found = {
      title: !title.trim() ? "Give the note a title." : title.trim().length > 200 ? "Use 200 characters or fewer." : undefined,
      content: content.length > 20_000 ? "Use 20,000 characters or fewer." : undefined,
    };
    setErrors(found);
    if (found.title || found.content) return;
    setSaving(true);
    try {
      const saved = isNew
        ? await apiClient<Note>(`/api/boards/${boardId}/notes`, { method: "POST", body: { title: title.trim(), content } })
        : await apiClient<Note>(`/api/notes/${note.id}`, { method: "PATCH", body: { title: title.trim(), content } });
      showSuccess(isNew ? "Note added" : "Note saved");
      onSaved(saved);
      onClose();
    } catch (error) {
      const message = handleError(error, { toast: false });
      const fromServer = { title: fieldError(error, "title"), content: fieldError(error, "content") };
      setErrors(fromServer);
      if (!fromServer.title && !fromServer.content) setFormError(message);
      setSaving(false);
    }
  }

  async function remove() {
    if (!note) return;
    setDeleting(true);
    try {
      await apiClient(`/api/notes/${note.id}`, { method: "DELETE" });
      showSuccess("Note deleted");
      onDeleted(note.id);
      onClose();
    } catch (error) {
      handleError(error);
      setDeleting(false);
    }
  }

  if (!canEdit && note) {
    return (
      <BaseModal
        open
        onClose={onClose}
        title={note.title}
        description={`${note.author.name} · ${formatDate(note.updated_at)}`}
        size="lg"
        footer={
          <BaseButton variant="secondary" onClick={onClose}>
            Close
          </BaseButton>
        }
      >
        <p className="text-sm whitespace-pre-wrap text-ink-900">{note.content || "No content."}</p>
        <p className="mt-4 text-xs text-ink-500">Only the author and the board&apos;s Admins can edit this note.</p>
      </BaseModal>
    );
  }

  return (
    <>
      <BaseModal
        open
        onClose={onClose}
        size="lg"
        title={isNew ? "New note" : "Edit note"}
        description={note ? `${note.author.name} · ${formatDate(note.updated_at)}` : undefined}
        footer={
          <>
            {!isNew && (
              <BaseButton variant="destructive" onClick={() => setConfirming(true)} className="mr-auto">
                Delete
              </BaseButton>
            )}
            <BaseButton variant="secondary" onClick={onClose}>
              Cancel
            </BaseButton>
            <BaseButton type="submit" form={FORM_ID} loading={saving}>
              {isNew ? "Add note" : "Save"}
            </BaseButton>
          </>
        }
      >
        <form id={FORM_ID} noValidate onSubmit={onSubmit} className="space-y-4">
          <TextField label="Title" value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} />
          <TextAreaField
            label="Note"
            rows={10}
            placeholder="Decisions, checklists, links…"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            error={errors.content}
          />
          {formError && <FormAlert message={formError} />}
        </form>
      </BaseModal>
      <ConfirmDialog
        open={confirming}
        title="Delete this note?"
        confirmLabel="Delete note"
        loading={deleting}
        onConfirm={() => void remove()}
        onClose={() => setConfirming(false)}
      >
        <p>
          <b>{note?.title}</b> will be removed for everyone on the board.
        </p>
      </ConfirmDialog>
    </>
  );
}
