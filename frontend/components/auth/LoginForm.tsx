"use client";

/**
 * /login form (task 21, R2.3, R2.4). On success the session goes into AuthContext and the user
 * lands on /. On failure the message stays on the page, and so does the user.
 */
import { useRouter } from "next/navigation";
import { useState, type ChangeEvent, type FormEvent } from "react";
import FormAlert from "@/components/shared/FormAlert";
import SlowServerNotice from "@/components/auth/SlowServerNotice";
import BaseButton from "@/components/shared/BaseButton";
import TextField from "@/components/shared/TextField";
import { useAuth } from "@/context/AuthContext";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { useSlowRequest } from "@/hooks/useSlowRequest";
import { apiClient } from "@/lib/apiClient";
import { showSuccess } from "@/lib/toast";
import { hasErrors, validateLogin, type FieldErrors, type LoginField } from "@/lib/validation";
import type { LoginResult } from "@/types";

const FIELDS: LoginField[] = ["email", "password"];
const inputId = (field: LoginField) => `login-${field}`;

export default function LoginForm() {
  const router = useRouter();
  const { login } = useAuth();
  const { handleError } = useErrorHandler();
  const { slow, track } = useSlowRequest();
  const [values, setValues] = useState<Record<LoginField, string>>({ email: "", password: "" });
  const [errors, setErrors] = useState<FieldErrors<LoginField>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function onChange(field: LoginField) {
    return (event: ChangeEvent<HTMLInputElement>) => {
      const next = { ...values, [field]: event.target.value };
      setValues(next);
      if (attempted) setErrors(validateLogin(next));
    };
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttempted(true);
    setFormError(null);

    const found = validateLogin(values);
    setErrors(found);
    if (hasErrors(found)) {
      const first = FIELDS.find((field) => found[field]);
      if (first) document.getElementById(inputId(first))?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const result = await track(
        apiClient<LoginResult>("/api/auth/login", {
          method: "POST",
          body: { email: values.email.trim(), password: values.password },
          token: null, // never send a leftover token with a login
        }),
      );
      login(result);
      showSuccess(`Welcome back, ${result.user.name}`);
      router.replace("/");
    } catch (error) {
      // Signed out, so a 401 keeps the server's "Invalid email or password" (design 6.4).
      // The message is shown on the page (R2.4), so no toast as well.
      setFormError(handleError(error, { toast: false }));
      setSubmitting(false);
    }
  }

  return (
    <form noValidate onSubmit={onSubmit} aria-label="Log in" className="space-y-4">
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
        autoComplete="current-password"
        value={values.password}
        onChange={onChange("password")}
        error={errors.password}
      />
      {formError && <FormAlert message={formError} />}
      <BaseButton type="submit" size="lg" loading={submitting} className="w-full">
        Log in
      </BaseButton>
      <SlowServerNotice show={slow} />
    </form>
  );
}
