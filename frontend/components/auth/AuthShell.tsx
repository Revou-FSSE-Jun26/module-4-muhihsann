import { Flag, LayoutGrid } from "lucide-react";
import type { ReactNode } from "react";
import BaseBadge from "@/components/shared/BaseBadge";
import IconTile from "@/components/shared/IconTile";
import { cn } from "@/lib/cn";
import { columnTone, priorityLabel, priorityTone } from "@/lib/theme";
import type { ColumnColor, Priority } from "@/types";

/** Static sample board for the side panel. Decorative only, so it's hidden from screen readers. */
const preview: Array<{ name: string; color: ColumnColor; cards: Array<{ code: string; title: string; priority: Priority }> }> = [
  {
    name: "Not Started",
    color: "gray",
    cards: [
      { code: "WEB-12", title: "Draft the pricing page", priority: "medium" },
      { code: "WEB-15", title: "Collect logo files", priority: "low" },
    ],
  },
  {
    name: "Pending",
    color: "pink",
    cards: [{ code: "WEB-9", title: "Fix the checkout bug", priority: "urgent" }],
  },
  {
    name: "Completed",
    color: "green",
    cards: [
      { code: "WEB-4", title: "Set up analytics", priority: "high" },
      { code: "WEB-2", title: "Kick-off meeting", priority: "low" },
    ],
  },
];

function BoardPreview() {
  return (
    <div aria-hidden="true" className="grid grid-cols-3 gap-3">
      {preview.map((column) => (
        <div key={column.name} className="rounded-2xl bg-white/5 p-2.5 ring-1 ring-white/10">
          <span className={cn("inline-block rounded-lg px-2 py-0.5 text-xs font-medium", columnTone[column.color])}>
            {column.name}
          </span>
          <ul className="mt-2.5 space-y-2">
            {column.cards.map((card) => (
              <li key={card.code} className="rounded-xl bg-panel p-2.5 shadow-sm">
                <p className="text-[10px] font-semibold text-ink-400">{card.code}</p>
                <p className="mt-0.5 text-xs leading-snug font-semibold text-ink-900">{card.title}</p>
                <BaseBadge
                  className="mt-2"
                  color={priorityTone[card.priority]}
                  icon={<Flag size={14} strokeWidth={1.75} />}
                >
                  {priorityLabel[card.priority]}
                </BaseBadge>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/**
 * Frame for /login and /register (design 6.1). Full screen: the form on the left, and from
 * the lg breakpoint a dark panel with a sample board on the right. On phones, only the form.
 */
export default function AuthShell({
  title,
  subtitle,
  footer,
  children,
}: {
  title: string;
  subtitle: string;
  footer: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="grid min-h-dvh bg-panel lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <main className="flex flex-col px-5 py-8 sm:px-10">
        <div className="flex items-center gap-2.5">
          <IconTile size="sm">
            <LayoutGrid size={16} strokeWidth={1.75} />
          </IconTile>
          <span className="text-base font-bold tracking-tight">RevoTask</span>
        </div>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10 animate-fade-in">
          <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">{title}</h1>
          <p className="mt-1.5 text-sm text-ink-500">{subtitle}</p>
          <div className="mt-7">{children}</div>
          <p className="mt-6 text-center text-sm text-ink-500">{footer}</p>
        </div>
      </main>

      <aside className="relative hidden overflow-hidden bg-ink-900 p-10 text-white lg:flex lg:flex-col lg:justify-center">
        <div className="mx-auto w-full max-w-xl">
          <p className="text-sm font-semibold text-brand-300">Boards, columns, and cards</p>
          <h2 className="mt-2 text-3xl leading-tight font-bold tracking-tight">
            See every task, and move it forward with a drag.
          </h2>
          <p className="mt-3 max-w-md text-sm text-ink-300">
            Admins shape the board. Everyone on it can add cards, move them between columns, and comment.
          </p>
          <div className="mt-10">
            <BoardPreview />
          </div>
        </div>
      </aside>
    </div>
  );
}
