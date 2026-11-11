import { daysUntil } from "@/lib/dates";
import { getProjectSummaries, type ProjectSummary } from "./projects";

const ACTIVE_STATUSES = ["LEAD", "QUOTED", "APPROVED", "IN_PROGRESS", "REVIEW", "REVISIONS"];

export type DebtTotal = {
  total: number;
  clients: number;
};

export type DashboardData = {
  burning: ProjectSummary[];
  debtsByCurrency: Record<string, DebtTotal>;
  deliveredUnpaid: ProjectSummary[];
  review: ProjectSummary[];
};

export function getDashboard(): DashboardData {
  const summaries = getProjectSummaries();

  const burning = summaries
    .filter(
      (summary) =>
        ACTIVE_STATUSES.includes(summary.project.status) &&
        summary.project.deadline != null &&
        daysUntil(summary.project.deadline) <= 3,
    )
    .sort((a, b) => (a.project.deadline ?? "").localeCompare(b.project.deadline ?? ""));

  const debtsByCurrency: Record<string, DebtTotal> = {};
  const debtClients: Record<string, Set<string>> = {};

  for (const summary of summaries) {
    if (summary.debtMinor <= 0) continue;
    const currency = summary.project.currency;
    debtsByCurrency[currency] = {
      total: (debtsByCurrency[currency]?.total ?? 0) + summary.debtMinor,
      clients: 0,
    };
    (debtClients[currency] ??= new Set()).add(summary.project.clientId);
  }

  for (const currency of Object.keys(debtsByCurrency)) {
    debtsByCurrency[currency].clients = debtClients[currency]?.size ?? 0;
  }

  const deliveredUnpaid = summaries
    .filter((summary) => summary.project.status === "DELIVERED" && summary.debtMinor > 0)
    .sort((a, b) => b.overdueDays - a.overdueDays);

  const review = summaries
    .filter((summary) => summary.project.status === "REVIEW")
    .sort((a, b) => (a.project.deadline ?? "").localeCompare(b.project.deadline ?? ""));

  return { burning, debtsByCurrency, deliveredUnpaid, review };
}
