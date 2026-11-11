import { cache } from "react";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { payments, projects, quoteItems, revisions, stages, timeEntries } from "@/lib/db/schema";
import type { Payment, Project, QuoteItem, Revision, Stage, TimeEntry } from "@/lib/db/schema";
import {
  contractAmountMinor,
  debtMinor,
  isOverdue,
  overdueDays,
  paidInProjectCurrency,
  paymentState,
  taxMinor,
  type PaymentState,
} from "@/lib/derived";
import { todayISO } from "@/lib/dates";
import { groupBy } from "./helpers";

/** Срок оплаты с учётом режима: плавающий и неизвестный не дают даты. */
export function effectiveDueDate(project: Project): string | null {
  if (project.paymentMode === "DATE" && project.paymentDueDate) return project.paymentDueDate;
  if (project.deadlineMode === "DATE" && project.deadline) return project.deadline;
  return null;
}

export type ProjectSummary = {
  project: Project;
  contractMinor: number;
  paidMinor: number;
  debtMinor: number;
  taxMinor: number;
  paymentState: PaymentState;
  overdue: boolean;
  overdueDays: number;
  planDays: number;
  factDays: number;
};

export const getProjectSummaries = cache((): ProjectSummary[] => {
  const projectRows = db.select().from(projects).orderBy(desc(projects.updatedAt)).all();
  const itemRows = db.select().from(quoteItems).all();
  const paymentRows = db.select().from(payments).all();
  const timeRows = db.select().from(timeEntries).all();

  const itemsByProject = groupBy(itemRows, (item) => item.projectId);
  const paymentsByProject = groupBy(paymentRows, (payment) => payment.projectId);
  const timeByProject = groupBy(timeRows, (entry) => entry.projectId);
  const today = todayISO();

  return projectRows.map((project) => {
    const items = itemsByProject.get(project.id) ?? [];
    const projectPayments = paymentsByProject.get(project.id) ?? [];
    const projectTime = timeByProject.get(project.id) ?? [];

    const contract = contractAmountMinor(items);
    const paid = paidInProjectCurrency(projectPayments, project.currency);
    const debt = debtMinor(contract, paid);
    const dueDate = effectiveDueDate(project);
    const overdue = isOverdue(debt, dueDate, today);

    return {
      project,
      contractMinor: contract,
      paidMinor: paid,
      debtMinor: debt,
      taxMinor: taxMinor(paid, project.entityType),
      paymentState: paymentState(contract, paid),
      overdue,
      overdueDays: overdue ? overdueDays(dueDate, today) : 0,
      planDays: items
        .filter((item) => item.kind === "DAY")
        .reduce((sum, item) => sum + item.qty, 0),
      factDays: projectTime.reduce((sum, entry) => sum + entry.days, 0),
    };
  });
});

export type ProjectOption = { id: string; title: string; currency: string };

export function getProjectOptions(): ProjectOption[] {
  return db
    .select({ id: projects.id, title: projects.title, currency: projects.currency })
    .from(projects)
    .orderBy(asc(projects.title))
    .all();
}

export type ProjectFilters = {
  q?: string;
  status?: string;
  currency?: string;
  onlyDebt?: boolean;
};

export function listProjects(filters: ProjectFilters = {}): ProjectSummary[] {
  let rows = getProjectSummaries();

  if (filters.q) {
    const query = filters.q.toLowerCase();
    rows = rows.filter(
      (row) =>
        row.project.title.toLowerCase().includes(query) ||
        (row.project.clientName?.toLowerCase().includes(query) ?? false),
    );
  }
  if (filters.status) rows = rows.filter((row) => row.project.status === filters.status);
  if (filters.currency) rows = rows.filter((row) => row.project.currency === filters.currency);
  if (filters.onlyDebt) rows = rows.filter((row) => row.debtMinor > 0);

  return rows;
}

export type ProjectDetail = {
  project: Project;
  stages: Stage[];
  items: QuoteItem[];
  payments: Payment[];
  timeEntries: TimeEntry[];
  revisions: Revision[];
  contractMinor: number;
  paidMinor: number;
  debtMinor: number;
  taxMinor: number;
  paymentState: PaymentState;
  overdue: boolean;
  overdueDays: number;
  planDays: number;
  factDays: number;
};

export function getProjectDetail(id: string): ProjectDetail | null {
  const project = db.select().from(projects).where(eq(projects.id, id)).get();
  if (!project) return null;

  const projectStages = db
    .select()
    .from(stages)
    .where(eq(stages.projectId, id))
    .orderBy(asc(stages.orderIndex))
    .all();
  const items = db
    .select()
    .from(quoteItems)
    .where(eq(quoteItems.projectId, id))
    .orderBy(asc(quoteItems.orderIndex))
    .all();
  const projectPayments = db
    .select()
    .from(payments)
    .where(eq(payments.projectId, id))
    .orderBy(desc(payments.paidAt))
    .all();
  const projectTime = db
    .select()
    .from(timeEntries)
    .where(eq(timeEntries.projectId, id))
    .orderBy(desc(timeEntries.date))
    .all();
  const projectRevisions = db
    .select()
    .from(revisions)
    .where(eq(revisions.projectId, id))
    .orderBy(asc(revisions.roundNumber))
    .all();

  const contract = contractAmountMinor(items);
  const paid = paidInProjectCurrency(projectPayments, project.currency);
  const debt = debtMinor(contract, paid);
  const dueDate = effectiveDueDate(project);
  const today = todayISO();
  const overdue = isOverdue(debt, dueDate, today);

  return {
    project,
    stages: projectStages,
    items,
    payments: projectPayments,
    timeEntries: projectTime,
    revisions: projectRevisions,
    contractMinor: contract,
    paidMinor: paid,
    debtMinor: debt,
    taxMinor: taxMinor(paid, project.entityType),
    paymentState: paymentState(contract, paid),
    overdue,
    overdueDays: overdue ? overdueDays(dueDate, today) : 0,
    planDays: items.filter((item) => item.kind === "DAY").reduce((sum, item) => sum + item.qty, 0),
    factDays: projectTime.reduce((sum, entry) => sum + entry.days, 0),
  };
}
