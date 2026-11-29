"use client";

/**
 * /register form (task 20, R1.4, R1.5). Controlled inputs, checked before any request is sent
 * (FE-07). After a failed submit, each field is re-checked as the user types.
 */
import { useRouter } from "next/navigation";
import { useState, type ChangeEvent, type FormEvent } from "react";
import FormAlert from "@/components/shared/FormAlert";
import SlowServerNotice from "@/components/auth/SlowServerNotice";
import BaseButton from "@/components/shared/BaseButton";
import TextField from "@/components/shared/TextField";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { useSlowRequest } from "@/hooks/useSlowRequest";
import { apiClient } from "@/lib/apiClient";
import { fieldError, isApiError } from "@/lib/errors";
import { showSuccess } from "@/lib/toast";
import { PASSWORD_MIN, hasErrors, validateRegister, type FieldErrors, type RegisterField } from "@/lib/validation";
import type { User } from "@/types";

const FIELDS: RegisterField[] = ["name", "email", "password"];
const inputId = (field: RegisterField) => `register-${field}`;

/** Field errors from the API's 400 details or 409 conflict. Anything else stays form-level. */
function serverFieldErrors(error: unknown): FieldErrors<RegisterField> {
  if (!isApiError(error)) return {};
  if (error.statusCode === 409) return { email: error.message };
  const errors: FieldErrors<RegisterField> = {};
  for (const field of FIELDS) {
    const message = fieldError(error, field);
    if (message) errors[field] = message;
  }
  return errors;
}

export default function RegisterForm() {
  const router = useRouter();
  const { handleError } = useErrorHandler();
  const { slow, track } = useSlowRequest();
  const [values, setValues] = useState<Record<RegisterField, string>>({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState<FieldErrors<RegisterField>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function onChange(field: RegisterField) {
    return (event: ChangeEvent<HTMLInputElement>) => {
      const next = { ...values, [field]: event.target.value };
      setValues(next);
      if (attempted) setErrors(validateRegister(next));
    };
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttempted(true);
    setFormError(null);

    const found = validateRegister(values);
    setErrors(found);
    if (hasErrors(found)) {
      const first = FIELDS.find((field) => found[field]);
      if (first) document.getElementById(inputId(first))?.focus();
      return;
    }

    setSubmitting(true);
    try {
      await track(
        apiClient<User>("/api/auth/register", {
          method: "POST",
          body: { name: values.name.trim(), email: values.email.trim(), password: values.password },
          token: null,
        }),
      );
      showSuccess("Account created. Log in to continue.");
      router.replace("/login");
    } catch (error) {
      // Every error is shown on the page (under a field or above the button), so no toast.
      const message = handleError(error, { toast: false });
      const fromServer = serverFieldErrors(error);
      setErrors(fromServer);
      if (!hasErrors(fromServer)) setFormError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form noValidate onSubmit={onSubmit} aria-label="Create account" className="space-y-4">
      <TextField
        id={inputId("name")}
        label="Name"
        autoComplete="name"
        placeholder="Your full name"
        value={values.name}
        onChange={onChange("name")}
        error={errors.name}
      />
      <TextField
        id={inputId("email")}
        label="Email"
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="you@example.com"
        value={values.email}
        onChange={onChange("email")}
        error={errors.email}
      />
      <TextField
        id={inputId("password")}
        label="Password"
        type="password"
        autoComplete="new-password"
        value={values.password}
        onChange={onChange("password")}
        error={errors.password}
        hint={`At least ${PASSWORD_MIN} characters.`}
      />
      {formError && <FormAlert message={formError} />}
      <BaseButton type="submit" size="lg" loading={submitting} className="w-full">
        Create account
      </BaseButton>
      <SlowServerNotice show={slow} />
    </form>
  );
}
