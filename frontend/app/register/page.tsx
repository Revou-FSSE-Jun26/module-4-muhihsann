import type { Metadata } from "next";
import Link from "next/link";
import AuthShell from "@/components/auth/AuthShell";
import RegisterForm from "@/components/auth/RegisterForm";

export const metadata: Metadata = { title: "Create account" };

/** Server shell around the client form (FE-02). proxy.ts sends signed-in users to /. */
export default function RegisterPage() {
  return (
    <AuthShell
      title="Create your account"
      subtitle="Start a board, invite your team, and track the work."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-brand-600 hover:text-brand-700">
            Log in
          </Link>
        </>
      }
    >
      <RegisterForm />
    </AuthShell>
  );
}
