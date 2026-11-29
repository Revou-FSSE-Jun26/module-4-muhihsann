import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";

import AppToaster from "@/components/layout/AppToaster";
import { AuthProvider } from "@/context/AuthContext";
import { getServerSession } from "@/lib/serverAuth";

import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "RevoTask", template: "%s · RevoTask" },
  description: "Plan work on boards, move cards between columns, and track your tasks.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Read once here so every page starts with the same session on the server and in the browser.
  const session = await getServerSession();
  return (
    <html lang="en" className={jakarta.variable}>
      <body className="min-h-screen font-sans">
        <AuthProvider initialToken={session.token} initialUser={session.user}>
          {children}
        </AuthProvider>
        <AppToaster />
      </body>
    </html>
  );
}
