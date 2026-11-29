import { ChevronRight, FolderKanban, Hourglass, ListChecks, Timer, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import IconTile from "@/components/shared/IconTile";
import { formatMinutes } from "@/lib/format";
import type { Stats } from "@/types";

interface StatCard {
  label: string;
  value: string;
  href: string;
  icon: LucideIcon;
}

/**
 * The five workload numbers from GET /api/users/me/stats (task 50, R22.3, FE-19). A Server
 * Component: it only renders what the page fetched. Each card links to where the number comes from.
 */
export default function StatCards({ stats }: { stats: Stats }) {
  const cards: StatCard[] = [
    { label: "Active Users", value: String(stats.active_users), href: "/activity", icon: Users },
    { label: "Active Projects", value: String(stats.active_projects), href: "/#boards", icon: FolderKanban },
    { label: "Number of Tasks", value: String(stats.total_tasks), href: "/my-tasks", icon: ListChecks },
    { label: "Pending Tasks", value: String(stats.pending_tasks), href: "/my-tasks", icon: Hourglass },
    {
      label: "Time Tracked (Week)",
      value: formatMinutes(stats.time_tracked_week_minutes),
      href: "/my-tasks",
      icon: Timer,
    },
  ];

  return (
    <ul aria-label="Your workload" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 xl:grid-cols-5">
      {cards.map(({ label, value, href, icon: Icon }) => (
        <li
          key={label}
          className="flex flex-col gap-3 rounded-2xl border border-line bg-panel p-3 transition-transform duration-200 ease-out-soft hover:-translate-y-0.5"
        >
          <div className="flex items-start justify-between gap-1.5">
            <IconTile>
              <Icon size={18} strokeWidth={1.75} />
            </IconTile>
            <Link
              href={href}
              aria-label={`View details: ${label}`}
              className="inline-flex items-center gap-px text-[11px] whitespace-nowrap text-ink-700 hover:text-brand-600"
            >
              View Details
              <ChevronRight aria-hidden="true" size={14} strokeWidth={1.75} />
            </Link>
          </div>
          <div>
            <p className="text-xl leading-none font-extrabold tracking-tight tabular-nums sm:text-[23px]">{value}</p>
            <p className="mt-1.5 text-[12.5px] text-ink-700">{label}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
