import { AWAITING_CLIENT_STATUSES, IN_WORK_STATUSES } from "./constants";
import { daysUntil } from "./dates";
import { isBillable } from "./derived";
import { CURRENCIES } from "./money";

export type DashboardProjectLike = {
  project: {
    id: string;
    title: string;
    status: string;
    currency: string;
    deadlineMode: string;
    deadline: string | null;
    archivedAt: number | null;
    archiveReason: string | null;
    updatedAt: number;
  };
  debtMinor: number;
  billable: boolean;
  overdue: boolean;
  overdueDays: number;
};

export type DebtTotal = {
  total: number;
  overdue: number;
  projects: number;
};

export type DashboardBuckets<T extends DashboardProjectLike> = {
  burning: T[];
  overduePayments: T[];
  inWork: T[];
  readyToClose: T[];
  discussions: T[];
  awaitingClient: T[];
  awaitingPayment: T[];
  totalDebtorsCount: number;
  debtsByCurrency: Record<string, DebtTotal>;
  hasOverdue: boolean;
  urgentUniqueCount: number;
};

function currencyRank(currency: string): number {
  const index = (CURRENCIES as readonly string[]).indexOf(currency);
  return index === -1 ? CURRENCIES.length : index;
}

function isDeliveredOrCompleted(row: DashboardProjectLike): boolean {
  if (row.project.archivedAt != null) {
    return row.project.archiveReason === "COMPLETED";
  }
  return row.project.status === "DELIVERY";
}

function debtorGroupRank(row: DashboardProjectLike): number {
  if (row.overdue) return 0;
  if (isDeliveredOrCompleted(row)) return 1;
  return 2;
}

/**
 * Умная сортировка дебиторки (Финансы и «Сегодня»):
 * 1) просроченные (`overdueDays` убыв.),
 * 2) сданные (`DELIVERY`) и завершённые (`COMPLETED`),
 * 3) остальные активные (`IN_PROGRESS`, `REVIEW`, `REVISIONS`).
 * Внутри группы — по порядку валют `CURRENCIES` и сумме долга по убыванию.
 */
export function sortDebtors<T extends DashboardProjectLike>(rows: readonly T[]): T[] {
  return [...rows].sort((a, b) => {
    const groupDiff = debtorGroupRank(a) - debtorGroupRank(b);
    if (groupDiff !== 0) return groupDiff;

    if (a.overdue && b.overdue && b.overdueDays !== a.overdueDays) {
      return b.overdueDays - a.overdueDays;
    }

    const currencyDiff = currencyRank(a.project.currency) - currencyRank(b.project.currency);
    if (currencyDiff !== 0) return currencyDiff;

    if (b.debtMinor !== a.debtMinor) return b.debtMinor - a.debtMinor;

    return b.project.updatedAt - a.project.updatedAt;
  });
}

function deadlineUrgencyRank(row: DashboardProjectLike, now: Date): number {
  if (row.project.deadlineMode !== "DATE" || !row.project.deadline) return 3;
  const days = daysUntil(row.project.deadline, now);
  if (days < 0) return 0;
  if (days <= 3) return 1;
  return 2;
}

/**
 * Чистая группировка и сортировка данных для экрана «Сегодня» (Вариант 2А + 1А).
 * Вынесена отдельно от БД, чтобы все правила покрывались unit-тестами.
 */
export function buildDashboardData<T extends DashboardProjectLike>(
  all: readonly T[],
  now: Date = new Date(),
): DashboardBuckets<T> {
  const active = all.filter((row) => row.project.archivedAt == null);

  const burning = active
    .filter(
      (summary) =>
        summary.project.deadlineMode === "DATE" &&
        summary.project.deadline != null &&
        daysUntil(summary.project.deadline, now) <= 3,
    )
    .sort((a, b) => (a.project.deadline ?? "").localeCompare(b.project.deadline ?? ""));

  const inWork = active
    .filter((summary) => (IN_WORK_STATUSES as readonly string[]).includes(summary.project.status))
    .sort((a, b) => {
      const rankA = deadlineUrgencyRank(a, now);
      const rankB = deadlineUrgencyRank(b, now);
      if (rankA !== rankB) return rankA - rankB;
      if (rankA < 3) {
        const dateCmp = (a.project.deadline ?? "").localeCompare(b.project.deadline ?? "");
        if (dateCmp !== 0) return dateCmp;
      }
      const statusRankA = a.project.status === "REVISIONS" ? 0 : 1;
      const statusRankB = b.project.status === "REVISIONS" ? 0 : 1;
      if (statusRankA !== statusRankB) return statusRankA - statusRankB;
      return b.project.updatedAt - a.project.updatedAt;
    });

  const readyToClose = active
    .filter((summary) => summary.project.status === "DELIVERY" && summary.debtMinor <= 0)
    .sort((a, b) => b.project.updatedAt - a.project.updatedAt);

  const discussions = active
    .filter((summary) => summary.project.status === "DISCUSSION")
    .sort((a, b) => b.project.updatedAt - a.project.updatedAt);

  const awaitingClient = active
    .filter((summary) =>
      (AWAITING_CLIENT_STATUSES as readonly string[]).includes(summary.project.status),
    )
    .sort((a, b) => {
      const rankA = a.project.status === "REVIEW" ? 0 : 1;
      const rankB = b.project.status === "REVIEW" ? 0 : 1;
      if (rankA !== rankB) return rankA - rankB;
      return b.project.updatedAt - a.project.updatedAt;
    });

  const debtors = sortDebtors(
    all.filter(
      (row) =>
        row.debtMinor > 0 &&
        isBillable(row.project.status, row.project.archivedAt, row.project.archiveReason),
    ),
  );

  const overduePayments = debtors.filter((row) => row.overdue);

  const awaitingPayment = debtors.filter((row) => isDeliveredOrCompleted(row));

  const rawDebts: Record<string, DebtTotal> = {};
  for (const summary of debtors) {
    const currency = summary.project.currency;
    rawDebts[currency] ??= { total: 0, overdue: 0, projects: 0 };
    rawDebts[currency].total += summary.debtMinor;
    if (summary.overdue) rawDebts[currency].overdue += summary.debtMinor;
    rawDebts[currency].projects += 1;
  }

  const debtsByCurrency: Record<string, DebtTotal> = {};
  const orderedCurrencies = Object.keys(rawDebts).sort((a, b) => currencyRank(a) - currencyRank(b));
  for (const currency of orderedCurrencies) {
    debtsByCurrency[currency] = rawDebts[currency];
  }

  const hasOverdueDeadline = burning.some(
    (row) => row.project.deadline != null && daysUntil(row.project.deadline, now) < 0,
  );
  const urgentIds = new Set<string>([
    ...burning.map((row) => row.project.id),
    ...overduePayments.map((row) => row.project.id),
  ]);

  return {
    burning,
    overduePayments,
    inWork,
    readyToClose,
    discussions,
    awaitingClient,
    awaitingPayment,
    totalDebtorsCount: debtors.length,
    debtsByCurrency,
    hasOverdue: hasOverdueDeadline || overduePayments.length > 0,
    urgentUniqueCount: urgentIds.size,
  };
}
