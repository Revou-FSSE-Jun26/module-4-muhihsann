import { Compass } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import IconTile from "@/components/shared/IconTile";

export const metadata: Metadata = { title: "Page not found" };

/** Shown for any URL with no page, and when a page calls notFound() (for example a deleted board). */
export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-surface px-5">
      <div className="max-w-sm text-center animate-fade-in">
        <IconTile className="mx-auto">
          <Compass size={18} strokeWidth={1.75} />
        </IconTile>
        <h1 className="mt-5 text-2xl font-bold tracking-tight">Page not found</h1>
        <p className="mt-2 text-sm text-ink-500">
          This page doesn&apos;t exist, or the board was deleted or you were removed from it.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex h-10 items-center rounded-[10px] bg-brand-gradient px-4 text-sm font-semibold text-white shadow-md shadow-brand-600/30"
        >
          Back to Overview
        </Link>
      </div>
    </main>
  );
}
