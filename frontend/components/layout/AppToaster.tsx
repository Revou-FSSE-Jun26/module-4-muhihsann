"use client";

import { Toaster } from "@/lib/toast";

/**
 * Toast container, styled to the app (dark pill, bottom centre). Mounted once in the root layout.
 * Colours are theme variables from globals.css, never hex values (FE-17).
 */
export default function AppToaster() {
  return (
    <Toaster
      position="bottom-center"
      toastOptions={{
        className: "rounded-xl! bg-ink-900! px-3.5! py-2.5! text-sm! text-white! shadow-lg!",
        success: { iconTheme: { primary: "var(--color-toast-success)", secondary: "var(--color-ink-900)" } },
        error: { iconTheme: { primary: "var(--color-toast-error)", secondary: "var(--color-ink-900)" } },
      }}
    />
  );
}
