/**
 * The only module that talks to react-hot-toast (FE-04). Components call showSuccess /
 * showError / showLoading, so wording and styling live in one place.
 */
import toast, { Toaster } from "react-hot-toast";

export { Toaster };

const base = { duration: 3000 };

export function showSuccess(message: string): string {
  return toast.success(message, base);
}

export function showError(message: string): string {
  return toast.error(message, { ...base, duration: 4500 });
}

/** Shows a spinner toast until dismissed. Keep the returned id and pass it to dismissToast. */
export function showLoading(message: string): string {
  return toast.loading(message);
}

export function dismissToast(id?: string): void {
  toast.dismiss(id);
}
