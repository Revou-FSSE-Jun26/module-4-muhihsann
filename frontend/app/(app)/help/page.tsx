import { Keyboard, LifeBuoy, Rocket, ShieldCheck, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import PagePanel from "@/components/layout/PagePanel";
import IconTile from "@/components/shared/IconTile";

export const metadata: Metadata = { title: "Help Center" };

function Section({ id, title, icon: Icon, children }: { id: string; title: string; icon: LucideIcon; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-2xl border border-line p-5">
      <div className="flex items-center gap-3">
        <IconTile size="sm">
          <Icon size={16} strokeWidth={1.75} />
        </IconTile>
        <h2 id={id} className="text-[17px] font-bold tracking-tight">
          {title}
        </h2>
      </div>
      <div className="mt-3 space-y-2 text-sm leading-relaxed text-ink-700">{children}</div>
    </section>
  );
}

function Key({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded-md border border-line bg-surface px-1.5 py-0.5 font-sans text-xs font-semibold text-ink-900">
      {children}
    </kbd>
  );
}

/** Help Center (task 58, R28.1): getting started, roles, keyboard shortcuts, contact. Static. */
export default function HelpPage() {
  return (
    <PagePanel title="Help Center" subtitle="How RevoTask works, in five minutes.">
      <div className="grid gap-4 lg:grid-cols-2">
        <Section id="getting-started" title="Getting started" icon={Rocket}>
          <ol className="list-decimal space-y-1.5 pl-5">
            <li>Create a board from <b>New board</b> on the Overview or in the sidebar. You become its Admin.</li>
            <li>Add columns for your steps, for example Not Started, In Progress, Under Review, Completed.</li>
            <li>Add cards with <b>New</b> under a column, or <b>Create Task</b> in the top bar.</li>
            <li>Drag a card to another column as the work moves. The change saves straight away.</li>
            <li>Invite your team from <b>Members</b> on the board. They need a RevoTask account.</li>
          </ol>
        </Section>

        <Section id="roles" title="Board roles" icon={ShieldCheck}>
          <p>Roles are per board, so you can be an Admin on one board and a User on another.</p>
          <p>
            <b>Admin</b> can do everything: edit and delete cards, manage columns, rename or delete the board, manage
            members, and see Analytics.
          </p>
          <p>
            <b>User</b> can add cards, move them, comment, and log time. Card details show read-only, and column and
            board controls are hidden.
          </p>
        </Section>

        <Section id="shortcuts" title="Keyboard" icon={Keyboard}>
          <ul className="space-y-2">
            <li>
              <Key>Ctrl</Key> + <Key>K</Key> opens search across your boards and cards.
            </li>
            <li>
              <Key>Tab</Key> to a card&apos;s title and press <Key>Enter</Key> to open it.
            </li>
            <li>
              In a card, change <b>Status</b> to move it to another column without dragging.
            </li>
            <li>
              <Key>Esc</Key> closes a dialog, a menu, or the sidebar on a phone.
            </li>
          </ul>
        </Section>

        <Section id="contact" title="Contact" icon={LifeBuoy}>
          <p>Questions about a board? Ask one of its Admins: their names are under Members on the board.</p>
          <p>
            Something not working? Email{" "}
            <a href="mailto:support@revotask.dev" className="font-semibold text-brand-600 hover:text-brand-700">
              support@revotask.dev
            </a>{" "}
            with what you clicked and what you expected.
          </p>
          <p className="text-ink-500">
            The first page after a quiet spell can take up to a minute while the server wakes up. That&apos;s normal.
          </p>
        </Section>
      </div>
    </PagePanel>
  );
}
