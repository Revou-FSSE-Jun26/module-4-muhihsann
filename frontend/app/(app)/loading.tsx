import { LoaderCircle } from "lucide-react";

/**
 * Shown inside the shell while a signed-in page fetches on the server. The free API can take
 * up to a minute to wake (docs/deployment-notes.md), so the page says what's happening.
 */
export default function Loading() {
  return (
    <div className="p-3 shell:p-4">
      <div role="status" className="grid min-h-[60vh] place-items-center rounded-[20px] bg-panel p-6 text-center">
        <div>
          <LoaderCircle aria-hidden="true" size={20} strokeWidth={1.75} className="mx-auto animate-spin text-brand-500" />
          <p className="mt-3 text-sm font-semibold">Loading…</p>
          <p className="mt-1 text-xs text-ink-500">If the server was asleep, this can take up to a minute.</p>
        </div>
      </div>
    </div>
  );
}
