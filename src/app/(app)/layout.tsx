import { AppShell } from "@/components/app-shell";
import { requirePageAuth } from "@/lib/auth-server";
import {
  getClientSuggestions,
  getProjectOptions,
  getSidebarIndicators,
} from "@/lib/queries/projects";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const authEnabled = await requirePageAuth();
  const indicators = getSidebarIndicators();
  const clientSuggestions = getClientSuggestions();
  const paymentProjects = getProjectOptions("payment");
  const timeProjects = getProjectOptions("time");

  return (
    <AppShell
      authEnabled={authEnabled}
      indicators={indicators}
      clientSuggestions={clientSuggestions}
      paymentProjects={paymentProjects}
      timeProjects={timeProjects}
    >
      {children}
    </AppShell>
  );
}
