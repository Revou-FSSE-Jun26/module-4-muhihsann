import type { Metadata } from "next";
import Link from "next/link";
import PagePanel from "@/components/layout/PagePanel";
import PasswordForm from "@/components/settings/PasswordForm";

export const metadata: Metadata = { title: "Settings" };

/** Settings (task 59, R29.3): change your password. Name and email live on Profile. */
export default function SettingsPage() {
  return (
    <PagePanel title="Settings" subtitle="Account security.">
      <section aria-labelledby="password-heading">
        <h2 id="password-heading" className="text-[17px] font-bold tracking-tight">
          Change password
        </h2>
        <p className="mt-1 mb-4 text-sm text-ink-500">
          You stay logged in on this device. To change your name or email, go to{" "}
          <Link href="/profile" className="font-semibold text-brand-600 hover:text-brand-700">
            Profile
          </Link>
          .
        </p>
        <PasswordForm />
      </section>
    </PagePanel>
  );
}
