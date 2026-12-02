import { AppShell } from "@/components/app-shell";
import {
  getClientSuggestions,
  getProjectOptions,
  getSidebarIndicators,
} from "@/lib/queries/projects";

export const dynamic = "force-dynamic";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const indicators = getSidebarIndicators();
  const clientSuggestions = getClientSuggestions();
  const paymentProjects = getProjectOptions("payment");
  const timeProjects = getProjectOptions("time");

  return (
    <AppShell
      indicators={indicators}
      clientSuggestions={clientSuggestions}
      paymentProjects={paymentProjects}
      timeProjects={timeProjects}
    >
      {children}
    </AppShell>
  );
}
