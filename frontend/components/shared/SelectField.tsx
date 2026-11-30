import { ChevronDown } from "lucide-react";
import { useId, type SelectHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "id"> {
  id?: string;
  label: string;
  error?: string;
  options: ReadonlyArray<{ value: string; label: string }>;
}

/** Labelled native <select> (FE-05, FE-07), styled like TextField. The parent owns the value. */
export default function SelectField({ id, label, error, options, className, ...select }: SelectFieldProps) {
  const fallbackId = useId();
  const selectId = id ?? fallbackId;
  const messageId = `${selectId}-message`;
  return (
    <div className={className}>
      <label htmlFor={selectId} className="block text-xs font-semibold text-ink-700">
        {label}
      </label>
      <div className="relative mt-1.5">
        <select
          id={selectId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? messageId : undefined}
          className={cn(
            "h-10 w-full appearance-none rounded-[10px] border bg-panel pr-9 pl-3 text-sm text-ink-900",
            "transition-colors duration-150 focus:outline-none focus-visible:outline-2",
            error ? "border-red-400" : "border-line hover:border-ink-300 focus:border-brand-400",
          )}
          {...select}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          size={16}
          strokeWidth={1.75}
          className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-400"
        />
      </div>
      {error && (
        <p id={messageId} role="alert" className="mt-1.5 text-xs font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
