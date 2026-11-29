import ComponentShowcase from "@/components/dev/ComponentShowcase";
import Header from "@/components/layout/Header";

/*
 * Temporary home page (task 15). proxy.ts already keeps it behind login. The Dashboard
 * replaces the showcase in task 22, and the app shell replaces this Header layout.
 */
export default function Home() {
  return (
    <>
      <Header />
      <ComponentShowcase />
    </>
  );
}
