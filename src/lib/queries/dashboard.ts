import { daysUntil } from "@/lib/dates";
import { AWAITING_CLIENT_STATUSES, AWAITING_ME_STATUSES } from "@/lib/constants";
import { CURRENCIES } from "@/lib/money";
import { isBillable } from "@/lib/derived";
import { getProjectSummaries, listDebtors, type ProjectSummary } from "./projects";

export type DebtTotal = {
  total: number;
  overdue: number;
  projects: number;
};

export type DashboardData = {
  burning: ProjectSummary[];
  overduePayments: ProjectSummary[];
  awaitingMe: ProjectSummary[];
  awaitingClient: ProjectSummary[];
  topDebtors: ProjectSummary[];
  totalDebtorsCount: number;
  debtsByCurrency: Record<string, DebtTotal>;
  hasOverdue: boolean;
  urgentUniqueCount: number;
};

function deadlineUrgencyRank(summary: ProjectSummary): number {
  if (summary.project.deadlineMode !== "DATE" || !summary.project.deadline) return 2;
  const days = daysUntil(summary.project.deadline);
  if (days < 0) return 0;
  if (days <= 3) return 1;
  return 2;
}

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
    .sort((a, b) => {
      const rankDiff = deadlineUrgencyRank(a) - deadlineUrgencyRank(b);
      if (rankDiff !== 0) return rankDiff;
      if (deadlineUrgencyRank(a) < 2) {
        return (a.project.deadline ?? "").localeCompare(b.project.deadline ?? "");
      }
      return a.project.statusChangedAt - b.project.statusChangedAt;
    });

  const awaitingClient = summaries
    .filter((summary) =>
      (AWAITING_CLIENT_STATUSES as readonly string[]).includes(summary.project.status),
    )
    .sort((a, b) => a.project.statusChangedAt - b.project.statusChangedAt);

  const debtors = listDebtors().sort((a, b) => {
    if (b.overdueDays !== a.overdueDays) return b.overdueDays - a.overdueDays;
    return b.debtMinor - a.debtMinor;
  });

  const overduePayments = debtors.filter((row) => row.overdue);

  const rawDebts: Record<string, DebtTotal> = {};
  for (const summary of all) {
    if (summary.debtMinor <= 0) continue;
    if (
      !isBillable(summary.project.status, summary.project.archivedAt, summary.project.archiveReason)
    ) {
      continue;
    }
    const currency = summary.project.currency;
    rawDebts[currency] ??= { total: 0, overdue: 0, projects: 0 };
    rawDebts[currency].total += summary.debtMinor;
    if (summary.overdue) rawDebts[currency].overdue += summary.debtMinor;
    rawDebts[currency].projects += 1;
  }

  const debtsByCurrency: Record<string, DebtTotal> = {};
  const orderedCurrencies = Object.keys(rawDebts).sort((a, b) => {
    const ai = (CURRENCIES as readonly string[]).indexOf(a);
    const bi = (CURRENCIES as readonly string[]).indexOf(b);
    return (ai === -1 ? CURRENCIES.length : ai) - (bi === -1 ? CURRENCIES.length : bi);
  });
  for (const currency of orderedCurrencies) {
    debtsByCurrency[currency] = rawDebts[currency];
  }

  const hasOverdueDeadline = burning.some(
    (row) => row.project.deadline != null && daysUntil(row.project.deadline) < 0,
  );
  const urgentIds = new Set<string>([
    ...burning.map((row) => row.project.id),
    ...overduePayments.map((row) => row.project.id),
  ]);

  return {
    burning,
    overduePayments,
    awaitingMe,
    awaitingClient,
    topDebtors: debtors.slice(0, 5),
    totalDebtorsCount: debtors.length,
    debtsByCurrency,
    hasOverdue: hasOverdueDeadline || overduePayments.length > 0,
    urgentUniqueCount: urgentIds.size,
  };
}
