import { cache } from "react";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  clients,
  payments,
  projects,
  quoteItems,
  revisions,
  stages,
  timeEntries,
} from "@/lib/db/schema";
import type {
  Client,
  Payment,
  Project,
  QuoteItem,
  Revision,
  Stage,
  TimeEntry,
} from "@/lib/db/schema";
import {
  contractAmountMinor,
  debtMinor,
  isOverdue,
  overdueDays,
  paidInProjectCurrency,
  paymentState,
  type PaymentState,
} from "@/lib/derived";
import { todayISO } from "@/lib/dates";
import { groupBy } from "./helpers";

export type ProjectSummary = {
  project: Project;
  client: Client | null;
  contractMinor: number;
  paidMinor: number;
  debtMinor: number;
  paymentState: PaymentState;
  overdue: boolean;
  overdueDays: number;
  planDays: number;
  factDays: number;
};

export const getProjectSummaries = cache((): ProjectSummary[] => {
  const projectRows = db.select().from(projects).orderBy(desc(projects.updatedAt)).all();
  const clientRows = db.select().from(clients).all();
  const itemRows = db.select().from(quoteItems).all();
  const paymentRows = db.select().from(payments).all();
  const timeRows = db.select().from(timeEntries).all();

  const clientsById = new Map(clientRows.map((client) => [client.id, client]));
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
    const dueDate = project.paymentDueDate ?? project.deadline;
    const overdue = isOverdue(debt, dueDate, today);

    return {
      project,
      client: clientsById.get(project.clientId) ?? null,
      contractMinor: contract,
      paidMinor: paid,
      debtMinor: debt,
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
  clientId?: string;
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
        (row.client?.name.toLowerCase().includes(query) ?? false),
    );
  }
  if (filters.status) rows = rows.filter((row) => row.project.status === filters.status);
  if (filters.clientId) rows = rows.filter((row) => row.project.clientId === filters.clientId);
  if (filters.currency) rows = rows.filter((row) => row.project.currency === filters.currency);
  if (filters.onlyDebt) rows = rows.filter((row) => row.debtMinor > 0);

  return rows;
}

export type ProjectDetail = {
  project: Project;
  client: Client | null;
  stages: Stage[];
  items: QuoteItem[];
  payments: Payment[];
  timeEntries: TimeEntry[];
  revisions: Revision[];
  contractMinor: number;
  paidMinor: number;
  debtMinor: number;
  paymentState: PaymentState;
  overdue: boolean;
  overdueDays: number;
  planDays: number;
  factDays: number;
};

export function getProjectDetail(id: string): ProjectDetail | null {
  const project = db.select().from(projects).where(eq(projects.id, id)).get();
  if (!project) return null;

  const client = db.select().from(clients).where(eq(clients.id, project.clientId)).get() ?? null;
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
  const dueDate = project.paymentDueDate ?? project.deadline;
  const today = todayISO();
  const overdue = isOverdue(debt, dueDate, today);

  return {
    project,
    client,
    stages: projectStages,
    items,
    payments: projectPayments,
    timeEntries: projectTime,
    revisions: projectRevisions,
    contractMinor: contract,
    paidMinor: paid,
    debtMinor: debt,
    paymentState: paymentState(contract, paid),
    overdue,
    overdueDays: overdue ? overdueDays(dueDate, today) : 0,
    planDays: items.filter((item) => item.kind === "DAY").reduce((sum, item) => sum + item.qty, 0),
    factDays: projectTime.reduce((sum, entry) => sum + entry.days, 0),
  };
}
