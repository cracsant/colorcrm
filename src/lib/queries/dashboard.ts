import { daysUntil } from "@/lib/dates";
import { getProjectSummaries, type ProjectSummary } from "./projects";

const ACTIVE_STATUSES = ["LEAD", "QUOTED", "APPROVED", "IN_PROGRESS", "REVIEW", "REVISIONS"];

export type DebtTotal = {
  total: number;
  projects: number;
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
        summary.project.deadlineMode === "DATE" &&
        summary.project.deadline != null &&
        daysUntil(summary.project.deadline) <= 3,
    )
    .sort((a, b) => (a.project.deadline ?? "").localeCompare(b.project.deadline ?? ""));

  const debtsByCurrency: Record<string, DebtTotal> = {};

  for (const summary of summaries) {
    if (summary.debtMinor <= 0) continue;
    const currency = summary.project.currency;
    debtsByCurrency[currency] ??= { total: 0, projects: 0 };
    debtsByCurrency[currency].total += summary.debtMinor;
    debtsByCurrency[currency].projects += 1;
  }

  const deliveredUnpaid = summaries
    .filter((summary) => summary.project.status === "DELIVERED" && summary.debtMinor > 0)
    .sort((a, b) => b.overdueDays - a.overdueDays);

  const review = summaries
    .filter((summary) => summary.project.status === "REVIEW")
    .sort((a, b) => (a.project.deadline ?? "").localeCompare(b.project.deadline ?? ""));

  return { burning, debtsByCurrency, deliveredUnpaid, review };
}
