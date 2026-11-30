"use client";

/**
 * Add-card form in BaseModal (task 23.3, R7.1, R19.2, FE-06, FE-07). Admins and Users can both
 * create cards. The new card is handed back to the board, which slides it in.
 */
import { useState, type FormEvent } from "react";
import BaseButton from "@/components/shared/BaseButton";
import BaseModal from "@/components/shared/BaseModal";
import FormAlert from "@/components/shared/FormAlert";
import SelectField from "@/components/shared/SelectField";
import TextAreaField from "@/components/shared/TextAreaField";
import TextField from "@/components/shared/TextField";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { apiClient } from "@/lib/apiClient";
import { fieldError, isApiError } from "@/lib/errors";
import { priorityLabel } from "@/lib/theme";
import { showSuccess } from "@/lib/toast";
import { hasErrors, validateCard, type CardField, type FieldErrors } from "@/lib/validation";
import type { Card, Column, Member, Priority } from "@/types";

const FORM_ID = "add-card-form";
const PRIORITIES: Priority[] = ["low", "medium", "high", "urgent"];

type Errors = FieldErrors<CardField | "due_date" | "assignee_id">;

export default function AddCardForm({
  open,
  columns,
  members,
  defaultColumnId,
  onClose,
  onCreated,
}: {
  open: boolean;
  columns: Column[];
  members: Member[];
  defaultColumnId: string;
  onClose: () => void;
  onCreated: (card: Card) => void;
}) {
  const { handleError } = useErrorHandler();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [columnId, setColumnId] = useState(defaultColumnId);
  const [priority, setPriority] = useState<Priority>("medium");
  const [dueDate, setDueDate] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function reset() {
    setTitle("");
    setDescription("");
    setPriority("medium");
    setDueDate("");
    setAssigneeId("");
    setErrors({});
    setFormError(null);
    setAttempted(false);
  }

  function close() {
    reset();
    onClose();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttempted(true);
    setFormError(null);
    const found = validateCard({ title, description });
    setErrors(found);
    if (hasErrors(found)) return;

    setSubmitting(true);
    try {
      const card = await apiClient<Card>(`/api/columns/${columnId}/cards`, {
        method: "POST",
        body: {
          title: title.trim(),
          description: description.trim() || null,
          priority,
          due_date: dueDate || null,
          assignee_id: assigneeId || null,
        },
      });
      showSuccess(`${card.code} created`);
      onCreated(card);
      close();
    } catch (error) {
      const message = handleError(error, { toast: false });
      const fromServer: Errors = {};
      for (const field of ["title", "description", "due_date", "assignee_id"] as const) {
        const text = fieldError(error, field);
        if (text) fromServer[field] = text;
      }
      if (isApiError(error) && error.statusCode === 400 && !hasErrors(fromServer) && /assignee/i.test(error.message)) {
        fromServer.assignee_id = error.message;
      }
      setErrors(fromServer);
      if (!hasErrors(fromServer)) setFormError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <BaseModal
      open={open}
      onClose={close}
      title="New card"
      size="lg"
      footer={
        <>
          <BaseButton variant="secondary" onClick={close}>
            Cancel
          </BaseButton>
          <BaseButton type="submit" form={FORM_ID} loading={submitting}>
            Create card
          </BaseButton>
        </>
      }
    >
      <form id={FORM_ID} noValidate onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
        <TextField
          className="sm:col-span-2"
          label="Title"
          placeholder="What needs to be done?"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (attempted) setErrors((prev) => ({ ...prev, title: validateCard({ title: e.target.value, description }).title }));
          }}
          error={errors.title}
        />
        <TextAreaField
          className="sm:col-span-2"
          label="Description"
          rows={3}
          placeholder="Optional"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          error={errors.description}
        />
        <SelectField
          label="Column"
          value={columnId}
          onChange={(e) => setColumnId(e.target.value)}
          options={columns.map((c) => ({ value: c.id, label: c.name }))}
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
    </BaseModal>
  );
}
