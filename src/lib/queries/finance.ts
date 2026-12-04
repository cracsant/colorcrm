import { taxMinor, yearTotals, type YearTotals } from "@/lib/derived";
import type { Payment, Project } from "@/lib/db/schema";
import { getAllPaymentsCached, getAllProjectsCached } from "./helpers";
import { getProjectSummaries, listDebtors, type ProjectSummary } from "./projects";

export type JournalRow = {
  payment: Payment;
  project: Project | null;
};

export type FinanceData = {
  journal: JournalRow[];
  received: Record<string, number>;
  tax: Record<string, number>;
  debts: Record<string, { total: number; overdue: number }>;
  debtors: ProjectSummary[];
};

export function getPaymentJournal(period?: string, currency?: string): JournalRow[] {
  const paymentRows = getAllPaymentsCached();
  const projectRows = getAllProjectsCached();

  const projectsById = new Map(projectRows.map((project) => [project.id, project]));

  return paymentRows
    .filter((payment) => !period || payment.paidAt.startsWith(period))
    .filter((payment) => !currency || payment.currency === currency)
    .sort((a, b) => {
      const dateCmp = b.paidAt.localeCompare(a.paidAt);
      return dateCmp !== 0 ? dateCmp : b.createdAt - a.createdAt;
    })
    .map((payment) => ({
      payment,
      project: projectsById.get(payment.projectId) ?? null,
    }));
}

export function getFinance(month?: string, currency?: string): FinanceData {
  const journal = getPaymentJournal(month, currency);

  const paymentRows = getAllPaymentsCached();
  const projectRows = getAllProjectsCached();
  const projectsById = new Map(projectRows.map((project) => [project.id, project]));

  const monthPayments = paymentRows
    .filter((payment) => !month || payment.paidAt.startsWith(month))
    .filter((payment) => !currency || payment.currency === currency);

  const received: Record<string, number> = {};
  const tax: Record<string, number> = {};

  for (const payment of monthPayments) {
    received[payment.currency] = (received[payment.currency] ?? 0) + payment.amountMinor;
    const project = projectsById.get(payment.projectId);
    const entityType = project?.entityType ?? "INDIVIDUAL";
    tax[payment.currency] =
      (tax[payment.currency] ?? 0) + taxMinor(payment.amountMinor, entityType);
  }

  const debtors = listDebtors().filter((row) => !currency || row.project.currency === currency);

  const debts: Record<string, { total: number; overdue: number }> = {};
  for (const summary of debtors) {
    const projectCurrency = summary.project.currency;
    debts[projectCurrency] ??= { total: 0, overdue: 0 };
    debts[projectCurrency].total += summary.debtMinor;
    if (summary.overdue) debts[projectCurrency].overdue += summary.debtMinor;
  }

  // Сводка должна показывать валюты, даже если долгов по ним нет.
  for (const summary of getProjectSummaries()) {
    if (currency && summary.project.currency !== currency) continue;
    if (summary.project.archivedAt != null) continue;
    if (summary.earnedMinor > 0) debts[summary.project.currency] ??= { total: 0, overdue: 0 };
  }

  return { journal, received, tax, debts, debtors };
}

/** Годовая сводка: поступления и налог по месяцам, раздельно по валютам. */
export function getYearTotals(year: number, currency?: string): YearTotals[] {
  const paymentRows = getAllPaymentsCached();
  const projectRows = getAllProjectsCached();
  const projectsById = new Map(projectRows.map((project) => [project.id, project]));

  const taxable = paymentRows
    .filter((payment) => !currency || payment.currency === currency)
    .map((payment) => ({
      amountMinor: payment.amountMinor,
      currency: payment.currency,
      paidAt: payment.paidAt,
      entityType: projectsById.get(payment.projectId)?.entityType ?? "INDIVIDUAL",
    }));

  return yearTotals(taxable, year);
}

/** Годы, за которые есть хотя бы один платёж, — для выбора периода. */
export function getPaymentYears(): number[] {
  const rows = getAllPaymentsCached();
  const years = new Set(rows.map((row) => Number(row.paidAt.slice(0, 4))));
  return [...years].filter((year) => Number.isFinite(year) && year > 1900).sort((a, b) => b - a);
}
