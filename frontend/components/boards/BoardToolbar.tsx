"use client";

/**
 * Search, Filter, and New above the board (tasks 23.5 and 52, R14, R31). The search box
 * updates as you type; the board debounces what it filters by (FE-11).
 */
import { Check, ListFilter, Plus, Search, X } from "lucide-react";
import BaseButton from "@/components/shared/BaseButton";
import Dropdown from "@/components/shared/Dropdown";
import IconButton from "@/components/shared/IconButton";
import MenuItem from "@/components/shared/MenuItem";
import { priorityLabel } from "@/lib/theme";
import type { Priority } from "@/types";

const PRIORITIES: Priority[] = ["urgent", "high", "medium", "low"];

export default function BoardToolbar({
  query,
  onQuery,
  priorities,
  onTogglePriority,
  onClearPriorities,
  canCreate,
  onNewCard,
}: {
  query: string;
  onQuery: (value: string) => void;
  priorities: ReadonlySet<Priority>;
  onTogglePriority: (priority: Priority) => void;
  onClearPriorities: () => void;
  canCreate: boolean;
  onNewCard: () => void;
}) {
  return (
    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
      <Dropdown
        strategy="fixed"
        width={200}
        trigger={(props) => (
          <BaseButton variant="secondary" {...props}>
            <ListFilter aria-hidden="true" size={16} strokeWidth={1.75} />
            Filter
            {priorities.size > 0 && (
              <span className="grid h-5 min-w-5 place-items-center rounded-md bg-brand-100 px-1 text-[11px] font-bold text-brand-700 tabular-nums">
                {priorities.size}
                <span className="sr-only"> selected</span>
              </span>
            )}
          </BaseButton>
        )}
      >
        {() => (
          <>
            <p className="px-2.5 pt-1 pb-1.5 text-[11px] font-semibold tracking-wide text-ink-400 uppercase">Priority</p>
            {PRIORITIES.map((p) => (
              <MenuItem
                key={p}
                pressed={priorities.has(p)}
                onClick={() => onTogglePriority(p)}
                icon={<Check size={14} strokeWidth={1.75} className={priorities.has(p) ? "text-brand-600" : "opacity-0"} />}
              >
                {priorityLabel[p]}
              </MenuItem>
            ))}
            {priorities.size > 0 && (
              <>
                <div className="my-1 border-t border-line" />
                <MenuItem icon={<X size={14} strokeWidth={1.75} />} onClick={onClearPriorities}>
                  Clear filter
                </MenuItem>
              </>
            )}
          </>
        )}
      </Dropdown>

      {/* Phone: search gets its own row on top, Filter and New share the row below. */}
      <label className="relative order-first flex h-9 w-full items-center rounded-[10px] border border-line bg-panel text-ink-700 focus-within:border-brand-300 sm:order-none sm:w-60">
        <Search aria-hidden="true" size={16} strokeWidth={1.75} className="pointer-events-none absolute left-3 text-ink-400" />
        <span className="sr-only">Search cards</span>
        <input
          type="search"
          data-testid="search-input"
          placeholder="Search cards"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          className="h-full w-full rounded-[10px] bg-transparent pr-9 pl-9 text-sm placeholder:text-ink-400 focus:outline-none"
        />
        {query && (
          <span className="absolute right-1 inline-flex">
            <IconButton label="Clear search" size="sm" onClick={() => onQuery("")}>
              <X aria-hidden="true" size={14} strokeWidth={1.75} />
            </IconButton>
          </span>
        )}
      </label>

      {canCreate && (
        <BaseButton onClick={onNewCard}>
          <Plus aria-hidden="true" size={16} strokeWidth={1.75} />
          New
        </BaseButton>
      )}
    </div>
  );
}
