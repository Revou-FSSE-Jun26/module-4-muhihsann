import type { Metadata } from "next";
import PagePanel from "@/components/layout/PagePanel";
import NotesView from "@/components/notes/NotesView";
import { serverApi } from "@/lib/serverAuth";
import type { Board } from "@/types";

export const metadata: Metadata = { title: "Notes" };

/** Notes (task 56, R26.4). The board list comes from the server; notes load per board. */
export default async function NotesPage() {
  const boards = await serverApi<Board[]>("/api/boards");
  return (
    <PagePanel title="Notes" subtitle="Shared notes for each board.">
      <NotesView boards={boards} />
    </PagePanel>
  );
}
