import type { Metadata } from "next";
import MonthCalendar from "@/components/calendar/MonthCalendar";
import PagePanel from "@/components/layout/PagePanel";

export const metadata: Metadata = { title: "Calendar" };

/** Calendar (task 54, R24.3): due dates across all your boards. */
export default function CalendarPage() {
  return (
    <PagePanel title="Calendar" subtitle="Due dates across all your boards.">
      <MonthCalendar />
    </PagePanel>
  );
}
