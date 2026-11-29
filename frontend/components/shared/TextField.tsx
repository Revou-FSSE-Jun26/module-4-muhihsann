import { useId, type InputHTMLAttributes, type Ref } from "react";
import { cn } from "@/lib/cn";

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  id?: string;
  label: string;
  /** Shown under the input, linked with aria-describedby, and announced (FE-07). */
  error?: string;
  /** Help text under the input while there is no error. */
  hint?: string;
  ref?: Ref<HTMLInputElement>;
}

/**
 * Labelled text input for every form (FE-05, FE-07, design 6.5). The parent owns the value
 * (controlled input). The error replaces the hint, so a screen reader hears one message.
 */
export default function TextField({ id, label, error, hint, className, ref, ...input }: TextFieldProps) {
  const fallbackId = useId();
  const inputId = id ?? fallbackId;
  const messageId = `${inputId}-message`;
  const message = error ?? hint;

  return (
    <div className={className}>
      <label htmlFor={inputId} className="block text-xs font-semibold text-ink-700">
        {label}
      </label>
      <input
        ref={ref}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? messageId : undefined}
        className={cn(
          "mt-1.5 h-10 w-full rounded-[10px] border bg-panel px-3 text-sm text-ink-900 placeholder:text-ink-400",
          "transition-colors duration-150 focus:outline-none focus-visible:outline-2",
          error ? "border-red-400 focus:border-red-500" : "border-line hover:border-ink-300 focus:border-brand-400",
        )}
        {...input}
      />
      {message && (
        <p
          id={messageId}
          role={error ? "alert" : undefined}
          className={cn("mt-1.5 text-xs", error ? "font-medium text-red-600" : "text-ink-500")}
        >
          {message}
        </p>
      )}
    </div>
  );
}
