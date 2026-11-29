import { CircleAlert } from "lucide-react";

/**
 * A form-level error shown on the page, above the submit button (R2.4). Field errors go
 * under their own input instead (TextField).
 */
export default function FormAlert({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-[10px] bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700 ring-1 ring-red-200"
    >
      <CircleAlert aria-hidden="true" size={16} strokeWidth={1.75} className="mt-0.5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
