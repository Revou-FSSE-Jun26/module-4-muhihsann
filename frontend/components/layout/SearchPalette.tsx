"use client";

/**
 * Search palette (task 60, R30.3, FE-06, FE-11). Ctrl+K (⌘K on a Mac) or Search in the sidebar
 * opens it. It asks GET /api/search 300 ms after the last keystroke, drops answers to older
 * queries, and Enter opens the first result.
 */
import { Columns3, CornerDownLeft, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import BaseModal from "@/components/shared/BaseModal";
import MenuItem from "@/components/shared/MenuItem";
import { useDebounce } from "@/hooks/useDebounce";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { apiClient } from "@/lib/apiClient";
import type { SearchResult } from "@/types";

export default function SearchPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { handleError } = useErrorHandler();
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{ q: string; data: SearchResult } | null>(null);
  const debounced = useDebounce(query.trim(), 300);
  const searching = debounced.length >= 2 && result?.q !== debounced;

  useEffect(() => {
    if (debounced.length < 2) return;
    const controller = new AbortController();
    apiClient<SearchResult>(`/api/search?q=${encodeURIComponent(debounced)}`, { signal: controller.signal })
      .then((data) => setResult({ q: debounced, data }))
      .catch((error) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        handleError(error);
      });
    return () => controller.abort(); // a newer query replaces this one
  }, [debounced, handleError]);

  function close() {
    setQuery("");
    setResult(null);
    onClose();
  }

  const data = result && result.q === debounced && debounced.length >= 2 ? result.data : null;
  const links = data ? [...data.boards.map((b) => `/boards/${b.id}`), ...data.cards.map((c) => `/boards/${c.board_id}`)] : [];

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (links[0]) {
      router.push(links[0]);
      close();
    }
  }

  return (
    <BaseModal open={open} onClose={close} title="Search" description="Boards and cards, by name, title, or code like WEB-4.">
      <form role="search" onSubmit={onSubmit}>
        <label className="relative flex h-11 items-center rounded-[12px] border border-line bg-panel focus-within:border-brand-300">
          <Search aria-hidden="true" size={18} strokeWidth={1.75} className="pointer-events-none absolute left-3 text-ink-400" />
          <span className="sr-only">Search boards and cards</span>
          <input
            data-autofocus
            type="search"
            placeholder="Search…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-full w-full rounded-[12px] bg-transparent pr-3 pl-10 text-sm placeholder:text-ink-400 focus:outline-none"
          />
        </label>
      </form>

      <div role="status" aria-live="polite" className="mt-4 min-h-24">
        {query.trim().length < 2 ? (
          <p className="text-sm text-ink-500">Type at least 2 characters.</p>
        ) : searching || !data ? (
          <p className="text-sm text-ink-500">Searching…</p>
        ) : data.boards.length + data.cards.length === 0 ? (
          <p className="text-sm text-ink-500">Nothing matches &ldquo;{debounced}&rdquo;.</p>
        ) : (
          <div className="flex flex-col gap-4">
            {data.boards.length > 0 && (
              <section aria-label="Boards">
                <p className="px-2.5 pb-1 text-[11px] font-semibold tracking-wide text-ink-400 uppercase">Boards</p>
                {data.boards.map((b) => (
                  <MenuItem key={b.id} href={`/boards/${b.id}`} onClick={close} icon={<Columns3 size={16} strokeWidth={1.75} />}>
                    {b.name} <span className="text-ink-400">· {b.key}</span>
                  </MenuItem>
                ))}
              </section>
            )}
            {data.cards.length > 0 && (
              <section aria-label="Cards">
                <p className="px-2.5 pb-1 text-[11px] font-semibold tracking-wide text-ink-400 uppercase">Cards</p>
                {data.cards.map((c) => (
                  <MenuItem key={c.id} href={`/boards/${c.board_id}`} onClick={close} wrap>
                    <span className="block">
                      <span className="text-xs font-semibold text-ink-500">{c.code}</span> {c.title}
                    </span>
                    <span className="block text-xs text-ink-500">
                      {c.board_name} · {c.column_name}
                    </span>
                  </MenuItem>
                ))}
              </section>
            )}
            <p className="flex items-center gap-1 px-2.5 text-xs text-ink-400">
              <CornerDownLeft aria-hidden="true" size={14} strokeWidth={1.75} /> Enter opens the first result
            </p>
          </div>
        )}
      </div>
    </BaseModal>
  );
}
