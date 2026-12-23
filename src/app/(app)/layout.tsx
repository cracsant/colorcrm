import { cookies } from "next/headers";
import { AppShell } from "@/components/app-shell";
import { requirePageAuth } from "@/lib/auth-server";
import {
  getClientSuggestions,
  getProjectOptions,
  getSearchProjects,
  getSidebarIndicators,
} from "@/lib/queries/projects";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const authEnabled = await requirePageAuth();
  const cookieStore = await cookies();
  const initialHideMoney = cookieStore.get("crm_hide_money")?.value === "1";
  const indicators = getSidebarIndicators();
  const clientSuggestions = getClientSuggestions();
  const allProjects = getProjectOptions("all");
  const searchProjects = getSearchProjects();
  const paymentProjects = getProjectOptions("payment");
  const timeProjects = getProjectOptions("time");

  return (
    <AppShell
      authEnabled={authEnabled}
      initialHideMoney={initialHideMoney}
      indicators={indicators}
      clientSuggestions={clientSuggestions}
      allProjects={allProjects}
      searchProjects={searchProjects}
      paymentProjects={paymentProjects}
      timeProjects={timeProjects}
    >
      {children}
    </AppShell>
  );
}
