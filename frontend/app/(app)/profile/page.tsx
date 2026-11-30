import type { Metadata } from "next";
import PagePanel from "@/components/layout/PagePanel";
import ProfileForm from "@/components/profile/ProfileForm";

export const metadata: Metadata = { title: "Profile" };

/** Profile (task 27, R15.5). Server shell around the client form, which reads AuthContext. */
export default function ProfilePage() {
  return (
    <PagePanel title="Profile" subtitle="Your name and the email you log in with.">
      <ProfileForm />
    </PagePanel>
  );
}
