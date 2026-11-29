"use client";

/**
 * Create-board form in BaseModal (task 22, R4.1, R4.7, FE-06, FE-07). On success it refreshes
 * the server data, so the Dashboard grid and the sidebar's Group Collections both show the board.
 */
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import FormAlert from "@/components/shared/FormAlert";
import BaseButton from "@/components/shared/BaseButton";
import BaseModal from "@/components/shared/BaseModal";
import TextField from "@/components/shared/TextField";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { apiClient } from "@/lib/apiClient";
import { fieldError } from "@/lib/errors";
import { showSuccess } from "@/lib/toast";
import { validateBoardName } from "@/lib/validation";
import type { Board } from "@/types";

const FORM_ID = "create-board-form";

export default function CreateBoardForm({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { handleError } = useErrorHandler();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function close() {
    setName("");
    setError(undefined);
    setFormError(null);
    setAttempted(false);
    onClose();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttempted(true);
    setFormError(null);
    const found = validateBoardName(name);
    setError(found);
    if (found) return;

    setSubmitting(true);
    try {
      const board = await apiClient<Board>("/api/boards", { method: "POST", body: { name: name.trim() } });
      showSuccess(`Board "${board.name}" created`);
      close();
      router.refresh(); // re-runs the server fetches: Dashboard grid and sidebar
    } catch (err) {
      const message = handleError(err, { toast: false });
      const onField = fieldError(err, "name");
      if (onField) setError(onField);
      else setFormError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <BaseModal
      open={open}
      onClose={close}
      title="New board"
      description="A board holds the columns and cards for one project."
      footer={
        <>
          <BaseButton variant="secondary" onClick={close}>
            Cancel
          </BaseButton>
          <BaseButton type="submit" form={FORM_ID} loading={submitting}>
            Create board
          </BaseButton>
        </>
      }
    >
      <form id={FORM_ID} noValidate onSubmit={onSubmit} className="space-y-4">
        <TextField
          label="Board name"
          placeholder="Website Redesign"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (attempted) setError(validateBoardName(e.target.value));
          }}
          error={error}
          hint="You'll be its Admin. You can add columns and members next."
        />
        {formError && <FormAlert message={formError} />}
      </form>
    </BaseModal>
  );
}
