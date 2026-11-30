"use client";

/**
 * Change password (task 59, R29.1–R29.3, BE-10, FE-07). The new password is checked against the
 * confirm field on the client; a wrong current password comes back from the API under its field.
 */
import { useState, type ChangeEvent, type FormEvent } from "react";
import BaseButton from "@/components/shared/BaseButton";
import FormAlert from "@/components/shared/FormAlert";
import TextField from "@/components/shared/TextField";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { apiClient } from "@/lib/apiClient";
import { fieldError } from "@/lib/errors";
import { showSuccess } from "@/lib/toast";
import { PASSWORD_MAX, PASSWORD_MIN, hasErrors, type FieldErrors } from "@/lib/validation";

type Field = "current" | "next" | "confirm";

function validate(v: Record<Field, string>): FieldErrors<Field> {
  const errors: FieldErrors<Field> = {};
  if (!v.current) errors.current = "Enter your current password.";
  if (v.next.length < PASSWORD_MIN) errors.next = `Use at least ${PASSWORD_MIN} characters.`;
  else if (v.next.length > PASSWORD_MAX) errors.next = `Use ${PASSWORD_MAX} characters or fewer.`;
  else if (v.next === v.current) errors.next = "Choose a password you haven't used here.";
  if (!errors.next && v.confirm !== v.next) errors.confirm = "The passwords don't match.";
  return errors;
}

const EMPTY: Record<Field, string> = { current: "", next: "", confirm: "" };

export default function PasswordForm() {
  const { handleError } = useErrorHandler();
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<FieldErrors<Field>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (field: Field) => (e: ChangeEvent<HTMLInputElement>) =>
    setValues((v) => ({ ...v, [field]: e.target.value }));

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const found = validate(values);
    setErrors(found);
    if (hasErrors(found)) return;
    setSaving(true);
    try {
      await apiClient("/api/users/me/password", {
        method: "PATCH",
        body: { current_password: values.current, new_password: values.next },
      });
      setValues(EMPTY);
      setErrors({});
      showSuccess("Password changed");
    } catch (error) {
      const message = handleError(error, { toast: false });
      const fromServer: FieldErrors<Field> = {
        current: fieldError(error, "current_password"),
        next: fieldError(error, "new_password"),
      };
      setErrors(fromServer);
      if (!hasErrors(fromServer)) setFormError(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form noValidate onSubmit={onSubmit} className="max-w-md space-y-4">
      <TextField
        label="Current password"
        type="password"
        autoComplete="current-password"
        value={values.current}
        onChange={set("current")}
        error={errors.current}
      />
      <TextField
        label="New password"
        type="password"
        autoComplete="new-password"
        value={values.next}
        onChange={set("next")}
        error={errors.next}
        hint={`At least ${PASSWORD_MIN} characters.`}
      />
      <TextField
        label="Confirm new password"
        type="password"
        autoComplete="new-password"
        value={values.confirm}
        onChange={set("confirm")}
        error={errors.confirm}
      />
      {formError && <FormAlert message={formError} />}
      <BaseButton type="submit" loading={saving}>
        Change password
      </BaseButton>
    </form>
  );
}
