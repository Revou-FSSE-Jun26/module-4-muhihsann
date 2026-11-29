"use client";

/*
 * Temporary: shows the shared components on the home page until the Dashboard replaces it in
 * task 22. Delete this folder then.
 */
import { Flag, FolderKanban, Hourglass, ListChecks, Plus, Timer, Users } from "lucide-react";
import { useState } from "react";

import BaseBadge from "@/components/shared/BaseBadge";
import BaseButton from "@/components/shared/BaseButton";
import BaseModal from "@/components/shared/BaseModal";
import IconTile from "@/components/shared/IconTile";
import { cn } from "@/lib/cn";
import { orderBetween } from "@/lib/ordering";
import { showSuccess } from "@/lib/toast";
import { columnTone, priorityLabel, priorityTone } from "@/lib/theme";
import type { ColumnColor, Priority } from "@/types";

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

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-sm font-semibold text-ink-700">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export default function ComponentShowcase() {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);

  function save() {
    setSaving(true);
    setTimeout(() => {
      setSaving(false);
      setOpen(false);
      showSuccess(title.trim() ? `Created "${title.trim()}"` : "Card created");
      setTitle("");
    }, 800);
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-line bg-panel p-6 sm:p-8">
        <p className="text-sm font-semibold text-brand-600">RevoTask</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Shared components</h1>
        <p className="mt-2 max-w-prose text-sm text-ink-500">
          Temporary page for checking the building blocks. The Dashboard replaces it once the pages are built.
        </p>

        <Section title="BaseButton">
          <div className="flex flex-wrap items-center gap-2">
            <BaseButton onClick={() => setOpen(true)}>
              <Plus aria-hidden="true" size={16} strokeWidth={1.75} /> Open modal
            </BaseButton>
            <BaseButton variant="secondary">Secondary</BaseButton>
            <BaseButton variant="destructive">Delete card</BaseButton>
            <BaseButton loading>Saving</BaseButton>
            <BaseButton size="sm" variant="secondary">
              Small
            </BaseButton>
            <BaseButton disabled>Disabled</BaseButton>
          </div>
        </Section>

        <Section title="BaseBadge (priority)">
          <div className="flex flex-wrap gap-2">
            {priorities.map((p) => (
              <BaseBadge key={p} color={priorityTone[p]} icon={<Flag size={14} strokeWidth={1.75} />}>
                {priorityLabel[p]}
              </BaseBadge>
            ))}
          </div>
        </Section>

        <Section title="Column colours">
          <ul className="flex flex-wrap gap-2">
            {columns.map((c) => (
              <li key={c.color} className={cn("rounded-lg px-2.5 py-1 text-sm", columnTone[c.color])}>
                {c.name}
              </li>
            ))}
          </ul>
        </Section>

        <Section title="IconTile">
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {stats.map(({ label, Icon }) => (
              <li key={label} className="flex flex-col gap-3 rounded-2xl border border-line bg-panel p-3">
                <IconTile>
                  <Icon size={18} strokeWidth={1.75} />
                </IconTile>
                <span className="text-sm text-ink-700">{label}</span>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="FLOAT ordering">
          <p className="text-sm text-ink-500">
            Dropping a card between orders 1024 and 2048 gives it{" "}
            <code className="rounded bg-surface px-1">{orderBetween(1024, 2048)}</code>. Only the moved card changes.
          </p>
        </Section>
      </div>

      <BaseModal
        open={open}
        onClose={() => setOpen(false)}
        title="New card"
        description="Try Tab, Shift+Tab, and Escape: focus stays inside until the modal closes."
        footer={
          <>
            <BaseButton variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </BaseButton>
            <BaseButton loading={saving} onClick={save}>
              Create card
            </BaseButton>
          </>
        }
      >
        <label htmlFor="demo-title" className="block text-xs font-semibold text-ink-500">
          Title
        </label>
        <input
          id="demo-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="What needs doing?"
          className="mt-1.5 h-10 w-full rounded-[10px] border border-line px-3 text-sm focus:border-brand-300"
        />
      </BaseModal>
    </main>
  );
}
