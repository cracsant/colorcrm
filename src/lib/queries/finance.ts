import { db } from "@/lib/db";
import { payments, projects } from "@/lib/db/schema";
import type { Payment, Project } from "@/lib/db/schema";
import { taxMinor } from "@/lib/derived";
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

export function getPaymentJournal(month?: string, currency?: string): JournalRow[] {
  const paymentRows = db.select().from(payments).all();
  const projectRows = db.select().from(projects).all();

  const projectsById = new Map(projectRows.map((project) => [project.id, project]));

  return paymentRows
    .filter((payment) => !month || payment.paidAt.startsWith(month))
    .filter((payment) => !currency || payment.currency === currency)
    .sort((a, b) => b.paidAt.localeCompare(a.paidAt))
    .map((payment) => ({
      payment,
      project: projectsById.get(payment.projectId) ?? null,
    }));
}

export function getFinance(month?: string, currency?: string): FinanceData {
  const journal = getPaymentJournal(month, currency);

  const paymentRows = db.select().from(payments).all();
  const projectRows = db.select().from(projects).all();
  const projectsById = new Map(projectRows.map((project) => [project.id, project]));

  const monthPayments = paymentRows
    .filter((payment) => !month || payment.paidAt.startsWith(month))
    .filter((payment) => !currency || payment.currency === currency);

  const received: Record<string, number> = {};
  const tax: Record<string, number> = {};

  for (const payment of monthPayments) {
    received[payment.currency] = (received[payment.currency] ?? 0) + payment.amountMinor;
    const project = projectsById.get(payment.projectId);
    const entityType = project?.entityType ?? "LEGAL";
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
    if (summary.project.archivedAt != null) continue;
    if (summary.earnedMinor > 0) debts[summary.project.currency] ??= { total: 0, overdue: 0 };
  }

  return { journal, received, tax, debts, debtors };
}
