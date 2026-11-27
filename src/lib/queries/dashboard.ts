import { daysUntil } from "@/lib/dates";
import { AWAITING_CLIENT_STATUSES, AWAITING_ME_STATUSES } from "@/lib/constants";
import { isBillable } from "@/lib/derived";
import { getProjectSummaries, type ProjectSummary } from "./projects";

export type DebtTotal = {
  total: number;
  projects: number;
};

export type DashboardData = {
  burning: ProjectSummary[];
  awaitingMe: ProjectSummary[];
  awaitingClient: ProjectSummary[];
  debtsByCurrency: Record<string, DebtTotal>;
};

export function getDashboard(): DashboardData {
  const all = getProjectSummaries();
  const summaries = all.filter((row) => row.project.archivedAt == null);

  const burning = summaries
    .filter(
      (summary) =>
        summary.project.deadlineMode === "DATE" &&
        summary.project.deadline != null &&
        daysUntil(summary.project.deadline) <= 3,
    )
    .sort((a, b) => (a.project.deadline ?? "").localeCompare(b.project.deadline ?? ""));

  const awaitingMe = summaries
    .filter((summary) =>
      (AWAITING_ME_STATUSES as readonly string[]).includes(summary.project.status),
    )
    .sort((a, b) => a.project.statusChangedAt - b.project.statusChangedAt);

  const awaitingClient = summaries
    .filter((summary) =>
      (AWAITING_CLIENT_STATUSES as readonly string[]).includes(summary.project.status),
    )
    .sort((a, b) => a.project.statusChangedAt - b.project.statusChangedAt);

  const debtsByCurrency: Record<string, DebtTotal> = {};

  for (const summary of all) {
    if (summary.debtMinor <= 0) continue;
    if (!isBillable(summary.project.status, summary.project.archivedAt, summary.project.archiveReason)) {
      continue;
    }
    const currency = summary.project.currency;
    debtsByCurrency[currency] ??= { total: 0, projects: 0 };
    debtsByCurrency[currency].total += summary.debtMinor;
    debtsByCurrency[currency].projects += 1;
  }

  return { burning, awaitingMe, awaitingClient, debtsByCurrency };
}
