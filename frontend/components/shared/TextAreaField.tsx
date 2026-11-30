import { useId, type Ref, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export interface TextAreaFieldProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id"> {
  id?: string;
  label: string;
  /** Hide the label visually but keep it for screen readers (a comment box under a heading). */
  hideLabel?: boolean;
  error?: string;
  hint?: string;
  ref?: Ref<HTMLTextAreaElement>;
}

/** Labelled multi-line input (FE-05, FE-07), styled like TextField. The parent owns the value. */
export default function TextAreaField({ id, label, hideLabel, error, hint, className, ref, ...area }: TextAreaFieldProps) {
  const fallbackId = useId();
  const areaId = id ?? fallbackId;
  const messageId = `${areaId}-message`;
  const message = error ?? hint;
  return (
    <div className={className}>
      <label htmlFor={areaId} className={cn("block text-xs font-semibold text-ink-700", hideLabel && "sr-only")}>
        {label}
      </label>
      <textarea
        ref={ref}
        id={areaId}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? messageId : undefined}
        className={cn(
          "w-full resize-y rounded-[10px] border bg-panel px-3 py-2 text-sm text-ink-900 placeholder:text-ink-400",
          "transition-colors duration-150 focus:outline-none focus-visible:outline-2",
          hideLabel ? "mt-0" : "mt-1.5",
          error ? "border-red-400 focus:border-red-500" : "border-line hover:border-ink-300 focus:border-brand-400",
        )}
        {...area}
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
