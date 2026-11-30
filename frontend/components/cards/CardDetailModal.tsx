"use client";

/**
 * Card details (tasks 24, 61, R7.2, R7.3, R7.5, R9.8, R19.7, R21.4, FE-06, FE-13, FE-20).
 * - Everyone: Status (moves the card; the keyboard path to drag-and-drop), comments, Log time.
 * - Admins: edit title, description, priority, due date, assignee; mark complete; delete.
 * - Users see those fields read-only. The API enforces the same rules (BE-09).
 */
import { CircleCheck, Flag, Trash } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import CommentList from "@/components/comments/CommentList";
import TimeLog from "@/components/cards/TimeLog";
import Avatar from "@/components/shared/Avatar";
import BaseBadge from "@/components/shared/BaseBadge";
import BaseButton from "@/components/shared/BaseButton";
import BaseModal from "@/components/shared/BaseModal";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import FormAlert from "@/components/shared/FormAlert";
import SelectField from "@/components/shared/SelectField";
import TextAreaField from "@/components/shared/TextAreaField";
import TextField from "@/components/shared/TextField";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { apiClient } from "@/lib/apiClient";
import { isOverdue } from "@/lib/board";
import { fieldError } from "@/lib/errors";
import { formatDate, formatShortDate } from "@/lib/format";
import { can } from "@/lib/permissions";
import { priorityLabel, priorityTone } from "@/lib/theme";
import { showSuccess } from "@/lib/toast";
import { hasErrors, validateCard, type FieldErrors } from "@/lib/validation";
import type { Card, Column, Member, Priority, Role } from "@/types";

const FORM_ID = "card-detail-form";
const PRIORITIES: Priority[] = ["low", "medium", "high", "urgent"];
type Field = "title" | "description" | "due_date" | "assignee_id";

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-ink-500">{label}</dt>
      <dd className="mt-1 text-sm text-ink-900">{children}</dd>
    </div>
  );
}

export default function CardDetailModal({
  card,
  columns,
  members,
  role,
  today,
  onClose,
  onMove,
  onUpdated,
  onDeleted,
  onCommentCountChange,
  onTimeLogged,
}: {
  card: Card;
  columns: Column[];
  members: Member[];
  role: Role;
  today: string;
  onClose: () => void;
  onMove: (columnId: string) => Promise<boolean>;
  onUpdated: (card: Card) => void;
  onDeleted: (cardId: string) => void;
  onCommentCountChange: (delta: number) => void;
  onTimeLogged: () => void;
}) {
  const { handleError } = useErrorHandler();
  const canEdit = can(role, "card.edit");
  const canDelete = can(role, "card.delete");
  const column = columns.find((c) => c.id === card.column_id);

  const [title, setTitle] = useState(card.title);
  const [description, setDescription] = useState(card.description ?? "");
  const [priority, setPriority] = useState<Priority>(card.priority);
  const [dueDate, setDueDate] = useState(card.due_date ?? "");
  const [assigneeId, setAssigneeId] = useState(card.assignee?.id ?? "");
  const [errors, setErrors] = useState<FieldErrors<Field>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [moving, setMoving] = useState(false);

  const changes: Record<string, unknown> = {};
  if (title.trim() !== card.title) changes.title = title.trim();
  if ((description.trim() || null) !== card.description) changes.description = description.trim() || null;
  if (priority !== card.priority) changes.priority = priority;
  if ((dueDate || null) !== card.due_date) changes.due_date = dueDate || null;
  if ((assigneeId || null) !== (card.assignee?.id ?? null)) changes.assignee_id = assigneeId || null;
  const dirty = Object.keys(changes).length > 0;

  async function patch(body: Record<string, unknown>): Promise<Card | null> {
    try {
      const saved = await apiClient<Card>(`/api/cards/${card.id}`, { method: "PATCH", body });
      onUpdated(saved);
      return saved;
    } catch (error) {
      const message = handleError(error, { toast: false });
      const fromServer: FieldErrors<Field> = {};
      for (const f of ["title", "description", "due_date", "assignee_id"] as const) {
        const text = fieldError(error, f);
        if (text) fromServer[f] = text;
      }
      setErrors(fromServer);
      if (!hasErrors(fromServer)) setFormError(message);
      return null;
    }
  }

  async function onSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const found = validateCard({ title, description });
    setErrors(found);
    if (hasErrors(found) || !dirty) return;
    setSaving(true);
    if (await patch(changes)) showSuccess("Card saved");
    setSaving(false);
  }

  async function toggleComplete() {
    setCompleting(true);
    const saved = await patch({ is_completed: card.completed_at === null });
    if (saved) showSuccess(saved.completed_at ? `${saved.code} completed` : `${saved.code} reopened`);
    setCompleting(false);
  }

  async function remove() {
    setDeleting(true);
    try {
      await apiClient(`/api/cards/${card.id}`, { method: "DELETE" });
      showSuccess(`${card.code} deleted`);
      setConfirmDelete(false);
      onDeleted(card.id);
    } catch (error) {
      handleError(error);
      setDeleting(false);
    }
  }

  const done = card.completed_at !== null;
  const overdue = isOverdue(card, today);

  return (
    <>
      <BaseModal
        open
        onClose={onClose}
        size="lg"
        title={card.title}
        description={`${card.code} · ${column?.name ?? ""} · created ${formatDate(card.created_at)}`}
        footer={
          <>
            {canDelete && (
              <BaseButton variant="destructive" onClick={() => setConfirmDelete(true)} className="mr-auto">
                <Trash aria-hidden="true" size={16} strokeWidth={1.75} />
                Delete
              </BaseButton>
            )}
            <BaseButton variant="secondary" onClick={onClose}>
              Close
            </BaseButton>
            {canEdit && (
              <BaseButton type="submit" form={FORM_ID} loading={saving} disabled={!dirty}>
                Save changes
              </BaseButton>
            )}
          </>
        }
      >
        <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_260px]">
          <div className="flex min-w-0 flex-col gap-6">
            {canEdit ? (
              <form id={FORM_ID} noValidate onSubmit={onSave} className="grid gap-4 sm:grid-cols-2">
                <TextField
                  className="sm:col-span-2"
                  label="Title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  error={errors.title}
                />
                <TextAreaField
                  className="sm:col-span-2"
                  label="Description"
                  rows={4}
                  placeholder="Add more detail"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  error={errors.description}
                />
                <SelectField
                  label="Priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as Priority)}
                  options={PRIORITIES.map((p) => ({ value: p, label: priorityLabel[p] }))}
                />
                <TextField
                  label="Due date"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  error={errors.due_date}
                />
                <SelectField
                  className="sm:col-span-2"
                  label="Assignee"
                  value={assigneeId}
                  onChange={(e) => setAssigneeId(e.target.value)}
                  error={errors.assignee_id}
                  options={[{ value: "", label: "Unassigned" }, ...members.map((m) => ({ value: m.user_id, label: m.name }))]}
                />
                {formError && (
                  <div className="sm:col-span-2">
                    <FormAlert message={formError} />
                  </div>
                )}
              </form>
            ) : (
              <dl className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <dt className="text-xs font-semibold text-ink-500">Description</dt>
                  <dd className="mt-1 text-sm whitespace-pre-wrap text-ink-900">
                    {card.description ?? <span className="text-ink-400">No description.</span>}
                  </dd>
                </div>
                <Fact label="Priority">
                  <BaseBadge color={priorityTone[card.priority]} icon={<Flag size={14} strokeWidth={1.75} />}>
                    {priorityLabel[card.priority]}
                  </BaseBadge>
                </Fact>
                <Fact label="Due date">
                  {card.due_date ? (
                    <span className={overdue ? "font-semibold text-red-600" : undefined}>
                      {overdue ? "Overdue: " : ""}
                      {formatShortDate(card.due_date)}
                    </span>
                  ) : (
                    <span className="text-ink-400">None</span>
                  )}
                </Fact>
                <Fact label="Assignee">
                  {card.assignee ? (
                    <span className="inline-flex items-center gap-2">
                      <Avatar id={card.assignee.id} name={card.assignee.name} />
                      {card.assignee.name}
                    </span>
                  ) : (
                    <span className="text-ink-400">Unassigned</span>
                  )}
                </Fact>
                <p className="text-xs text-ink-500 sm:col-span-2">Only an Admin can change these fields.</p>
              </dl>
            )}

            <CommentList cardId={card.id} onCountChange={onCommentCountChange} />
          </div>

          <aside className="flex flex-col gap-4">
            <SelectField
              label="Status"
              value={card.column_id}
              disabled={moving}
              onChange={async (e) => {
                setMoving(true);
                const ok = await onMove(e.target.value);
                setMoving(false);
                if (ok) showSuccess(`Moved to ${columns.find((c) => c.id === e.target.value)?.name ?? "column"}`);
              }}
              options={columns.map((c) => ({ value: c.id, label: c.name }))}
            />

            <div className="rounded-2xl border border-line p-3.5">
              <p className="flex items-center gap-1.5 text-sm font-bold">
                <CircleCheck aria-hidden="true" size={16} strokeWidth={1.75} className={done ? "text-green-600" : "text-ink-400"} />
                {done ? "Completed" : "Not completed"}
              </p>
              {done && <p className="mt-1 text-xs text-ink-500">on {formatDate(card.completed_at as string)}</p>}
              {canEdit && (
                <BaseButton size="sm" variant="secondary" loading={completing} onClick={() => void toggleComplete()} className="mt-3 w-full">
                  {done ? "Reopen" : "Mark complete"}
                </BaseButton>
              )}
            </div>

            <TimeLog cardId={card.id} onLogged={onTimeLogged} />
          </aside>
        </div>
      </BaseModal>

      <ConfirmDialog
        open={confirmDelete}
        title={`Delete ${card.code}?`}
        confirmLabel="Delete card"
        loading={deleting}
        onConfirm={() => void remove()}
        onClose={() => setConfirmDelete(false)}
      >
        <p>
          <b>{card.title}</b> and its comments will be removed from the board.
        </p>
      </ConfirmDialog>
    </>
  );
}
