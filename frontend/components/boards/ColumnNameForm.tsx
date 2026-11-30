"use client";

/**
 * One form for adding a column and renaming one (task 23.3, R6.1, R6.2, R6.6, FE-06, FE-07).
 * Admin only; the board hides the controls that open it for Users (FE-20).
 */
import { useState, type FormEvent } from "react";
import BaseButton from "@/components/shared/BaseButton";
import BaseModal from "@/components/shared/BaseModal";
import FormAlert from "@/components/shared/FormAlert";
import TextField from "@/components/shared/TextField";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { apiClient } from "@/lib/apiClient";
import { fieldError } from "@/lib/errors";
import { showSuccess } from "@/lib/toast";
import { validateColumnName } from "@/lib/validation";
import type { Column } from "@/types";

const FORM_ID = "column-name-form";

export default function ColumnNameForm({
  boardId,
  column,
  onClose,
  onSaved,
}: {
  boardId: string;
  /** The column to rename; omit to add a new one. */
  column?: Column;
  onClose: () => void;
  onSaved: (column: Column) => void;
}) {
  const { handleError } = useErrorHandler();
  const [name, setName] = useState(column?.name ?? "");
  const [error, setError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const renaming = column !== undefined;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttempted(true);
    setFormError(null);
    const found = validateColumnName(name);
    setError(found);
    if (found) return;

    setSubmitting(true);
    try {
      const saved = renaming
        ? await apiClient<Column>(`/api/columns/${column.id}`, { method: "PATCH", body: { name: name.trim() } })
        : await apiClient<Column>(`/api/boards/${boardId}/columns`, { method: "POST", body: { name: name.trim() } });
      showSuccess(renaming ? "Column renamed" : `Column "${saved.name}" added`);
      onSaved(saved);
      onClose();
    } catch (err) {
      const message = handleError(err, { toast: false });
      const onField = fieldError(err, "name");
      if (onField) setError(onField);
      else setFormError(message);
      setSubmitting(false);
    }
  }

  return (
    <BaseModal
      open
      onClose={onClose}
      title={renaming ? "Rename column" : "New column"}
      description={renaming ? undefined : "It's added at the end of the board."}
      footer={
        <>
          <BaseButton variant="secondary" onClick={onClose}>
            Cancel
          </BaseButton>
          <BaseButton type="submit" form={FORM_ID} loading={submitting}>
            {renaming ? "Save" : "Add column"}
          </BaseButton>
        </>
      }
    >
      <form id={FORM_ID} noValidate onSubmit={onSubmit} className="space-y-4">
        <TextField
          label="Column name"
          placeholder="Under Review"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (attempted) setError(validateColumnName(e.target.value));
          }}
          error={error}
        />
        {formError && <FormAlert message={formError} />}
      </form>
    </BaseModal>
  );
}
