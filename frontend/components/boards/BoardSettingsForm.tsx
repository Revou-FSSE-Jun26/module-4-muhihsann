"use client";

/**
 * Rename a board and change its card-code key (task 23.4, R4.3, R20.1). Admin only. Sends only
 * the fields that changed; the page refreshes so the sidebar and breadcrumbs show the new name.
 */
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import BaseButton from "@/components/shared/BaseButton";
import BaseModal from "@/components/shared/BaseModal";
import FormAlert from "@/components/shared/FormAlert";
import TextField from "@/components/shared/TextField";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { apiClient } from "@/lib/apiClient";
import { fieldError } from "@/lib/errors";
import { showSuccess } from "@/lib/toast";
import { validateBoardKey, validateBoardName } from "@/lib/validation";
import type { Board } from "@/types";

const FORM_ID = "board-settings-form";

export default function BoardSettingsForm({
  board,
  onClose,
}: {
  board: Pick<Board, "id" | "name" | "key">;
  onClose: () => void;
}) {
  const router = useRouter();
  const { handleError } = useErrorHandler();
  const [name, setName] = useState(board.name);
  const [key, setKey] = useState(board.key);
  const [errors, setErrors] = useState<{ name?: string; key?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const found = { name: validateBoardName(name), key: validateBoardKey(key) };
    setErrors(found);
    if (found.name || found.key) return;
    const body: Record<string, string> = {};
    if (name.trim() !== board.name) body.name = name.trim();
    if (key.trim().toUpperCase() !== board.key) body.key = key.trim().toUpperCase();
    if (Object.keys(body).length === 0) {
      onClose();
      return;
    }
    setSaving(true);
    try {
      await apiClient<Board>(`/api/boards/${board.id}`, { method: "PATCH", body });
      showSuccess("Board updated");
      onClose();
      router.refresh();
    } catch (error) {
      const message = handleError(error, { toast: false });
      const fromServer = { name: fieldError(error, "name"), key: fieldError(error, "key") };
      setErrors(fromServer);
      if (!fromServer.name && !fromServer.key) setFormError(message);
      setSaving(false);
    }
  }

  return (
    <BaseModal
      open
      onClose={onClose}
      title="Board settings"
      footer={
        <>
          <BaseButton variant="secondary" onClick={onClose}>
            Cancel
          </BaseButton>
          <BaseButton type="submit" form={FORM_ID} loading={saving}>
            Save
          </BaseButton>
        </>
      }
    >
      <form id={FORM_ID} noValidate onSubmit={onSubmit} className="space-y-4">
        <TextField label="Board name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
        <TextField
          label="Card key"
          value={key}
          onChange={(e) => setKey(e.target.value.toUpperCase())}
          error={errors.key}
          hint={`New cards are numbered ${key.trim().toUpperCase() || board.key}-1, -2, … Existing codes change too.`}
        />
        {formError && <FormAlert message={formError} />}
      </form>
    </BaseModal>
  );
}
