import type { Metadata } from "next";
import Link from "next/link";
import PagePanel from "@/components/layout/PagePanel";
import Avatar from "@/components/shared/Avatar";
import { activitySentence } from "@/lib/activity";
import { addDays, dayLabel } from "@/lib/calendar";
import { todayUtc } from "@/lib/format";
import { serverApi } from "@/lib/serverAuth";
import type { Activity, Page } from "@/types";

export const metadata: Metadata = { title: "Activity" };

const PER_PAGE = 50;

function dayHeading(day: string, today: string): string {
  if (day === today) return "Today";
  if (day === addDays(today, -1)) return "Yesterday";
  return dayLabel(day);
}

function timeOfDay(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
}

/**
 * Activity (task 55, R23.3). A Server Component (FE-02): what happened on your boards, newest
 * first, grouped by day (UTC). Older activity is one page back.
 */
export default async function ActivityPage({ searchParams }: PageProps<"/activity">) {
  const { page: pageParam } = await searchParams;
  const page = Math.max(1, Number.parseInt(typeof pageParam === "string" ? pageParam : "1", 10) || 1);
  const data = await serverApi<Page<Activity>>(`/api/activity?page=${page}&per_page=${PER_PAGE}`);
  const today = todayUtc();
  const days = new Map<string, Activity[]>();
  for (const item of data.items) {
    const day = item.created_at.slice(0, 10);
    days.set(day, [...(days.get(day) ?? []), item]);
  }
  const hasOlder = page * PER_PAGE < data.total;

  return (
    <PagePanel title="Activity" subtitle="What happened on your boards. Times are UTC.">
      {data.items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line px-6 py-12 text-center text-sm text-ink-500">
          Nothing yet. Activity appears when cards are created, moved, completed, or commented on.
        </p>
      ) : (
        <div className="flex flex-col gap-6">
          {[...days.entries()].map(([day, items]) => (
            <section key={day} aria-labelledby={`day-${day}`}>
              <h2 id={`day-${day}`} className="mb-2 text-sm font-bold">
                {dayHeading(day, today)}
              </h2>
              <ol className="overflow-hidden rounded-2xl border border-line">
                {items.map((a) => (
                  <li key={a.id} className="flex items-center gap-3 border-t border-line bg-card px-4 py-3 first:border-t-0">
                    <Avatar id={a.actor.id} name={a.actor.name} size="md" />
                    <p className="min-w-0 flex-1 text-sm">
                      <span className="font-semibold">{a.actor.name}</span> {activitySentence(a)}
                    </p>
                    <Link
                      href={`/boards/${a.board.id}`}
                      className="hidden shrink-0 text-xs font-semibold text-brand-600 hover:text-brand-700 sm:inline"
                    >
                      {a.board.name}
                    </Link>
                    <time dateTime={a.created_at} className="w-12 shrink-0 text-right text-xs text-ink-500 tabular-nums">
                      {timeOfDay(a.created_at)}
                    </time>
                  </li>
                ))}
              </ol>
            </section>
          ))}
          <div className="flex justify-between text-sm">
            {page > 1 ? (
              <Link href={page === 2 ? "/activity" : `/activity?page=${page - 1}`} className="font-semibold text-brand-600">
                Newer
              </Link>
            ) : (
              <span />
            )}
            {hasOlder && (
              <Link href={`/activity?page=${page + 1}`} className="font-semibold text-brand-600">
                Older
              </Link>
            )}
          </div>
        </div>
      )}
    </PagePanel>
  );
}
