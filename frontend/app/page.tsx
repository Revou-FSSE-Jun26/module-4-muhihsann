import { FolderKanban, Hourglass, ListChecks, Timer, Users } from "lucide-react";

import IconTile from "@/components/shared/IconTile";
import { cn } from "@/lib/cn";
import { columnTone, priorityLabel, priorityTone } from "@/lib/theme";
import type { ColumnColor, Priority } from "@/types";

/*
 * Temporary home page for the project skeleton (task 15). It shows the Iris tokens, the
 * status colours, and the icon set in use, so the theme can be checked before any feature
 * is built. The Dashboard replaces it in task 22.
 */

const stats = [
  { label: "Active Users", Icon: Users },
  { label: "Active Projects", Icon: FolderKanban },
  { label: "Number of Tasks", Icon: ListChecks },
  { label: "Pending Tasks", Icon: Hourglass },
  { label: "Time Tracked (Week)", Icon: Timer },
] as const;

const columns: Array<{ name: string; color: ColumnColor }> = [
  { name: "Not Started", color: "gray" },
  { name: "Pending", color: "pink" },
  { name: "Completed", color: "green" },
  { name: "Under Review", color: "peach" },
  { name: "Backlog", color: "blue" },
  { name: "Ideas", color: "violet" },
];

const priorities: Priority[] = ["low", "medium", "high", "urgent"];

export default function Home() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <section className="rounded-2xl border border-line bg-panel p-6 sm:p-8">
        <p className="text-sm font-semibold text-brand-600">RevoTask</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Frontend is set up</h1>
        <p className="mt-2 max-w-prose text-sm text-ink-500">
          Next.js, TypeScript (strict), and Tailwind with the Iris theme. This page checks the design
          tokens and is replaced by the Dashboard once the pages are built.
        </p>

        <h2 className="mt-8 text-sm font-semibold text-ink-700">Icon tiles</h2>
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {stats.map(({ label, Icon }) => (
            <li key={label} className="flex flex-col gap-3 rounded-2xl border border-line bg-panel p-3">
              <IconTile>
                <Icon size={18} strokeWidth={1.75} />
              </IconTile>
              <span className="text-sm text-ink-700">{label}</span>
            </li>
          ))}
        </ul>

        <h2 className="mt-8 text-sm font-semibold text-ink-700">Column colours</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {columns.map((c) => (
            <li key={c.color} className={cn("rounded-lg px-2.5 py-1 text-sm", columnTone[c.color])}>
              {c.name}
            </li>
          ))}
        </ul>

        <h2 className="mt-8 text-sm font-semibold text-ink-700">Priority badges</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {priorities.map((p) => (
            <li key={p} className={cn("rounded-md px-2 py-0.5 text-xs font-semibold", priorityTone[p])}>
              {priorityLabel[p]}
            </li>
          ))}
        </ul>

        <h2 className="mt-8 text-sm font-semibold text-ink-700">Brand scale</h2>
        <div className="mt-3 grid grid-cols-8 overflow-hidden rounded-xl border border-line">
          <span className="h-10 bg-brand-50" />
          <span className="h-10 bg-brand-100" />
          <span className="h-10 bg-brand-200" />
          <span className="h-10 bg-brand-300" />
          <span className="h-10 bg-brand-400" />
          <span className="h-10 bg-brand-500" />
          <span className="h-10 bg-brand-600" />
          <span className="h-10 bg-brand-700" />
        </div>
        <div className="mt-3 h-10 rounded-xl bg-brand-gradient shadow-lg shadow-brand-500/30" />
      </section>
    </main>
  );
}
