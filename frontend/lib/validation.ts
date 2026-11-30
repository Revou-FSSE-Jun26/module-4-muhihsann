/**
 * Client-side checks for the auth forms (FE-07, R1.4). The limits mirror RegisterSchema and
 * LoginSchema in the backend, so a form that passes here is not rejected with a 400 for the
 * same reason. The API still validates everything (BE-06).
 */

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

export type RegisterField = "name" | "email" | "password";
export type LoginField = "email" | "password";

export const NAME_MAX = 100;
export const EMAIL_MAX = 255;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

// Deliberately loose: one "@", something before it, and a dot in the domain. The server's
// fields.Email is the real check; this only catches typos before a request is sent.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function emailError(email: string): string | undefined {
  const value = email.trim();
  if (!value) return "Enter your email.";
  if (value.length > EMAIL_MAX || !EMAIL_PATTERN.test(value)) return "Enter a valid email address.";
  return undefined;
}

export function validateRegister(values: Record<RegisterField, string>): FieldErrors<RegisterField> {
  const errors: FieldErrors<RegisterField> = {};
  const name = values.name.trim();
  if (!name) errors.name = "Enter your name.";
  else if (name.length > NAME_MAX) errors.name = `Use ${NAME_MAX} characters or fewer.`;

  const email = emailError(values.email);
  if (email) errors.email = email;

  if (values.password.length < PASSWORD_MIN) errors.password = `Use at least ${PASSWORD_MIN} characters.`;
  else if (values.password.length > PASSWORD_MAX) errors.password = `Use ${PASSWORD_MAX} characters or fewer.`;
  return errors;
}

export function validateLogin(values: Record<LoginField, string>): FieldErrors<LoginField> {
  const errors: FieldErrors<LoginField> = {};
  const email = emailError(values.email);
  if (email) errors.email = email;
  if (!values.password) errors.password = "Enter your password.";
  return errors;
}

export function validateEmail(email: string): string | undefined {
  return emailError(email);
}

/** Mirrors BoardUpdateSchema.key: 2 to 5 letters, stored in capitals. */
export function validateBoardKey(key: string): string | undefined {
  return /^[A-Za-z]{2,5}$/.test(key.trim()) ? undefined : "Use 2 to 5 letters, A to Z.";
}

/** Mirrors BoardNameSchema: 1 to 100 characters after trimming. */
export const BOARD_NAME_MAX = 100;

export function validateBoardName(name: string): string | undefined {
  const value = name.trim();
  if (!value) return "Enter a board name.";
  if (value.length > BOARD_NAME_MAX) return `Use ${BOARD_NAME_MAX} characters or fewer.`;
  return undefined;
}

/** Mirrors ColumnNameSchema: 1 to 100 characters after trimming. */
export function validateColumnName(name: string): string | undefined {
  const value = name.trim();
  if (!value) return "Enter a column name.";
  if (value.length > 100) return "Use 100 characters or fewer.";
  return undefined;
}

export type CardField = "title" | "description";

/** Mirrors CardCreateSchema: title 1 to 200, description up to 5000. */
export function validateCard(values: { title: string; description: string }): FieldErrors<CardField> {
  const errors: FieldErrors<CardField> = {};
  const title = values.title.trim();
  if (!title) errors.title = "Enter a title.";
  else if (title.length > 200) errors.title = "Use 200 characters or fewer.";
  if (values.description.trim().length > 5000) errors.description = "Use 5000 characters or fewer.";
  return errors;
}

/** Mirrors CommentCreateSchema: 1 to 2000 characters after trimming. */
export function validateComment(content: string): string | undefined {
  const value = content.trim();
  if (!value) return "Write a comment first.";
  if (value.length > 2000) return "Use 2000 characters or fewer.";
  return undefined;
}

/** Mirrors TimeEntryCreateSchema: whole minutes from 1 to 1440, note up to 200. */
export function validateTime(values: { minutes: string; note: string }): FieldErrors<"minutes" | "note"> {
  const errors: FieldErrors<"minutes" | "note"> = {};
  const minutes = Number(values.minutes);
  if (!/^\d+$/.test(values.minutes.trim()) || minutes < 1 || minutes > 1440) {
    errors.minutes = "Enter whole minutes from 1 to 1440.";
  }
  if (values.note.trim().length > 200) errors.note = "Use 200 characters or fewer.";
  return errors;
}

export function hasErrors(errors: Record<string, string | undefined>): boolean {
  return Object.values(errors).some(Boolean);
}
