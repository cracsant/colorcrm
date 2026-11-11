import { cache } from "react";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { payments, projectExtras, projects, revisions, timeEntries } from "@/lib/db/schema";
import type { Payment, Project, ProjectExtra, Revision, TimeEntry } from "@/lib/db/schema";
import {
  billingBaseMinor,
  debtMinor,
  earnedMinor,
  hoursTotal,
  isBillable,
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
  baseMinor: number;
  extrasMinor: number;
  earnedMinor: number;
  paidMinor: number;
  debtMinor: number;
  taxMinor: number;
  paymentState: PaymentState;
  overdue: boolean;
  overdueDays: number;
  hours: number;
};

export const getProjectSummaries = cache((): ProjectSummary[] => {
  const projectRows = db.select().from(projects).orderBy(desc(projects.updatedAt)).all();
  const extraRows = db.select().from(projectExtras).all();
  const paymentRows = db.select().from(payments).all();
  const timeRows = db.select().from(timeEntries).all();

  const extrasByProject = groupBy(extraRows, (item) => item.projectId);
  const paymentsByProject = groupBy(paymentRows, (payment) => payment.projectId);
  const timeByProject = groupBy(timeRows, (entry) => entry.projectId);
  const today = todayISO();

  return projectRows.map((project) => {
    const extras = extrasByProject.get(project.id) ?? [];
    const projectPayments = paymentsByProject.get(project.id) ?? [];
    const projectTime = timeByProject.get(project.id) ?? [];

    const hours = hoursTotal(projectTime);
    const extrasMinor = extras.reduce((sum, item) => sum + item.amountMinor, 0);
    const base = billingBaseMinor(project, hours);
    const earned = earnedMinor(project, hours, extrasMinor);
    const paid = paidInProjectCurrency(projectPayments, project.currency);
    const debt = debtMinor(earned, paid);
    const dueDate = effectiveDueDate(project);
    const overdue = isOverdue(debt, dueDate, today);

    return {
      project,
      baseMinor: base,
      extrasMinor,
      earnedMinor: earned,
      paidMinor: paid,
      debtMinor: debt,
      taxMinor: taxMinor(paid, project.entityType),
      paymentState: paymentState(earned, paid),
      overdue,
      overdueDays: overdue ? overdueDays(dueDate, today) : 0,
      hours,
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
  archived?: boolean;
};

export function listProjects(filters: ProjectFilters = {}): ProjectSummary[] {
  let rows = getProjectSummaries();

  const wantArchived = filters.archived === true;
  rows = rows.filter((row) => (row.project.archivedAt != null) === wantArchived);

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

export function countArchived(): number {
  return getProjectSummaries().filter((row) => row.project.archivedAt != null).length;
}

/** Проекты с долгом, которые уже заработаны: от «В работе» и дальше либо в архиве. */
export function listDebtors(): ProjectSummary[] {
  return getProjectSummaries()
    .filter((row) => row.debtMinor > 0)
    .filter((row) => isBillable(row.project.status, row.project.archivedAt))
    .sort((a, b) => b.overdueDays - a.overdueDays);
}

export type ProjectDetail = {
  project: Project;
  extras: ProjectExtra[];
  payments: Payment[];
  timeEntries: TimeEntry[];
  revisions: Revision[];
  baseMinor: number;
  extrasMinor: number;
  earnedMinor: number;
  paidMinor: number;
  debtMinor: number;
  taxMinor: number;
  paymentState: PaymentState;
  overdue: boolean;
  overdueDays: number;
  hours: number;
};

export function getProjectDetail(id: string): ProjectDetail | null {
  const project = db.select().from(projects).where(eq(projects.id, id)).get();
  if (!project) return null;

  const extras = db
    .select()
    .from(projectExtras)
    .where(eq(projectExtras.projectId, id))
    .orderBy(asc(projectExtras.date))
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

  const hours = hoursTotal(projectTime);
  const extrasMinor = extras.reduce((sum, item) => sum + item.amountMinor, 0);
  const base = billingBaseMinor(project, hours);
  const earned = earnedMinor(project, hours, extrasMinor);
  const paid = paidInProjectCurrency(projectPayments, project.currency);
  const debt = debtMinor(earned, paid);
  const dueDate = effectiveDueDate(project);
  const today = todayISO();
  const overdue = isOverdue(debt, dueDate, today);

  return {
    project,
    extras,
    payments: projectPayments,
    timeEntries: projectTime,
    revisions: projectRevisions,
    baseMinor: base,
    extrasMinor,
    earnedMinor: earned,
    paidMinor: paid,
    debtMinor: debt,
    taxMinor: taxMinor(paid, project.entityType),
    paymentState: paymentState(earned, paid),
    overdue,
    overdueDays: overdue ? overdueDays(dueDate, today) : 0,
    hours,
  };
}
