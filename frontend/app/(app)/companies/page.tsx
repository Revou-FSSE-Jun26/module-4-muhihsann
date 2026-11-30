import type { Metadata } from "next";
import CompaniesView from "@/components/companies/CompaniesView";
import PagePanel from "@/components/layout/PagePanel";
import { serverApi } from "@/lib/serverAuth";
import type { Board, Company } from "@/types";

export const metadata: Metadata = { title: "Companies" };

/** Companies (task 57, R27.5): your companies and their boards, fetched on the server. */
export default async function CompaniesPage() {
  const [companies, boards] = await Promise.all([serverApi<Company[]>("/api/companies"), serverApi<Board[]>("/api/boards")]);
  return (
    <PagePanel title="Companies" subtitle="Group boards under the clients they're for.">
      <CompaniesView initialCompanies={companies} boards={boards} />
    </PagePanel>
  );
}
