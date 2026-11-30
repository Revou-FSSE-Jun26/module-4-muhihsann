"use client";

/**
 * Profile form (task 27, R15.2, R15.4, R15.5, FE-07). Pre-filled from AuthContext; on success the
 * new name is in the sidebar and greeting at once, because AuthContext and its cookie update.
 */
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import Avatar from "@/components/shared/Avatar";
import BaseButton from "@/components/shared/BaseButton";
import FormAlert from "@/components/shared/FormAlert";
import TextField from "@/components/shared/TextField";
import { useAuth } from "@/context/AuthContext";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { apiClient } from "@/lib/apiClient";
import { fieldError, isApiError } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { showSuccess } from "@/lib/toast";
import { hasErrors, validateEmail, type FieldErrors } from "@/lib/validation";
import type { User } from "@/types";

type Field = "name" | "email";

function validate(values: Record<Field, string>): FieldErrors<Field> {
  const errors: FieldErrors<Field> = {};
  const name = values.name.trim();
  if (!name) errors.name = "Enter your name.";
  else if (name.length > 100) errors.name = "Use 100 characters or fewer.";
  const email = validateEmail(values.email);
  if (email) errors.email = email;
  return errors;
}

export default function ProfileForm() {
  const router = useRouter();
  const { user, updateUser } = useAuth();
  const { handleError } = useErrorHandler();
  const [values, setValues] = useState<Record<Field, string>>({ name: user?.name ?? "", email: user?.email ?? "" });
  const [errors, setErrors] = useState<FieldErrors<Field>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!user) return null;
  const body: Partial<Record<Field, string>> = {};
  if (values.name.trim() !== user.name) body.name = values.name.trim();
  if (values.email.trim().toLowerCase() !== user.email) body.email = values.email.trim();
  const dirty = Object.keys(body).length > 0;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const found = validate(values);
    setErrors(found);
    if (hasErrors(found) || !dirty) return;
    setSaving(true);
    try {
      const saved = await apiClient<User>("/api/users/me", { method: "PATCH", body });
      updateUser(saved);
      setValues({ name: saved.name, email: saved.email });
      showSuccess("Profile updated");
      router.refresh(); // server-rendered names (greeting, members) pick it up too
    } catch (error) {
      const message = handleError(error, { toast: false });
      const fromServer: FieldErrors<Field> = { name: fieldError(error, "name"), email: fieldError(error, "email") };
      if (isApiError(error) && error.statusCode === 409) fromServer.email = error.message;
      setErrors(fromServer);
      if (!hasErrors(fromServer)) setFormError(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-6 md:grid-cols-[220px_minmax(0,1fr)]">
      <div className="flex items-center gap-3 md:flex-col md:items-start">
        <Avatar id={user.id} name={values.name.trim() || user.name} size="lg" className="md:size-16 md:text-lg" />
        <div>
          <p className="text-sm font-semibold">{user.name}</p>
          <p className="text-xs text-ink-500">Member since {formatDate(user.created_at)}</p>
        </div>
      </div>
      <form noValidate onSubmit={onSubmit} className="max-w-md space-y-4">
        <TextField
          label="Name"
          autoComplete="name"
          value={values.name}
          onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))}
          error={errors.name}
        />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          value={values.email}
          onChange={(e) => setValues((v) => ({ ...v, email: e.target.value }))}
          error={errors.email}
          hint="You log in with this address."
        />
        {formError && <FormAlert message={formError} />}
        <BaseButton type="submit" loading={saving} disabled={!dirty}>
          Save changes
        </BaseButton>
      </form>
    </div>
  );
}
