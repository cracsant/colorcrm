import { cache } from "react";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { payments, projectExtras, projects, revisions, timeEntries } from "@/lib/db/schema";
import type { Payment, Project, ProjectExtra, Revision, TimeEntry } from "@/lib/db/schema";
import type { ProjectTab } from "@/lib/constants";
import {
  computeProjectMetrics,
  isBillable,
  taxByCurrency,
  type PaymentState,
  type ProjectMetrics,
} from "@/lib/derived";
import { daysUntil, todayISO } from "@/lib/dates";
import { sortDebtors } from "@/lib/dashboard-logic";
import {
  filterProjectOptions,
  type ProjectOption,
  type ProjectOptionGroup,
} from "@/lib/project-options";
import { matchesProjectQuery, type SearchableProject } from "@/lib/search";
import {
  getAllExtrasCached,
  getAllPaymentsCached,
  getAllProjectsCached,
  getAllTimeEntriesCached,
  groupBy,
} from "./helpers";

export type { ProjectOption };

export type ProjectSummary = {
  project: Project;
} & ProjectMetrics;

export const getProjectSummaries = cache((): ProjectSummary[] => {
  const projectRows = getAllProjectsCached();
  const extraRows = getAllExtrasCached();
  const paymentRows = getAllPaymentsCached();
  const timeRows = getAllTimeEntriesCached();

  const extrasByProject = groupBy(extraRows, (item) => item.projectId);
  const paymentsByProject = groupBy(paymentRows, (payment) => payment.projectId);
  const timeByProject = groupBy(timeRows, (entry) => entry.projectId);
  const today = todayISO();

  return projectRows.map((project) => ({
    project,
    ...computeProjectMetrics(
      project,
      extrasByProject.get(project.id) ?? [],
      paymentsByProject.get(project.id) ?? [],
      timeByProject.get(project.id) ?? [],
      today,
    ),
  }));
});

export type SearchProjectItem = SearchableProject;

export function getSearchProjects(): SearchProjectItem[] {
  return getAllProjectsCached().map((project) => ({
    id: project.id,
    title: project.title,
    clientName: project.clientName,
    notes: project.notes,
    status: project.status,
    archivedAt: project.archivedAt,
    archiveReason: project.archiveReason,
  }));
}

const GROUP_RANK: Record<ProjectOptionGroup, number> = {
  active: 0,
  debt: 1,
  other: 2,
};

const getAllProjectOptionsCached = cache((): ProjectOption[] =>
  getProjectSummaries()
    .map((summary) => {
      const { project, debtMinor: debt, billable } = summary;
      let group: ProjectOptionGroup = "other";
      if (project.archivedAt == null) {
        group = "active";
      } else if (debt > 0 && billable) {
        group = "debt";
      }

      return {
        id: project.id,
        title: project.title,
        clientName: project.clientName,
        status: project.status,
        currency: project.currency,
        archivedAt: project.archivedAt,
        archiveReason: project.archiveReason,
        group,
        earnedMinor: summary.earnedMinor,
        debtMinor: debt,
        billingType: project.billingType,
        hourlyRateMinor: project.hourlyRateMinor,
      };
    })
    .sort((a, b) => {
      const rankDiff = GROUP_RANK[a.group ?? "other"] - GROUP_RANK[b.group ?? "other"];
      if (rankDiff !== 0) return rankDiff;
      return a.title.localeCompare(b.title, "ru", { sensitivity: "base" });
    }),
);

export function getProjectOptions(
  mode: "all" | "payment" | "time" = "all",
  includeProjectId?: string,
): ProjectOption[] {
  return filterProjectOptions(getAllProjectOptionsCached(), mode, includeProjectId);
}

/** Уникальные имена заказчиков из существующих проектов для автоподсказки <datalist>. */
export function getClientSuggestions(): string[] {
  const seen = new Set<string>();
  for (const project of getAllProjectsCached()) {
    const trimmed = project.clientName?.trim();
    if (trimmed) seen.add(trimmed);
  }
  return [...seen].sort((a, b) => a.localeCompare(b, "ru", { sensitivity: "base" }));
}

export type SidebarIndicators = {
  activeProjects: number;
  overdueCount: number;
  burningCount: number;
};

/** Лёгкие индикаторы для сайдбара: активные проекты, просрочки и горящие дедлайны. */
export function getSidebarIndicators(): SidebarIndicators {
  let activeProjects = 0;
  let overdueCount = 0;
  let burningCount = 0;

  for (const row of getProjectSummaries()) {
    const isActive = row.project.archivedAt == null;
    if (isActive) activeProjects += 1;

    const deadlineDays =
      isActive && row.project.deadlineMode === "DATE" && row.project.deadline != null
        ? daysUntil(row.project.deadline)
        : null;
    const deadlineOverdue = deadlineDays !== null && deadlineDays < 0;
    const deadlineBurning = deadlineDays !== null && deadlineDays >= 0 && deadlineDays <= 3;
    const paymentOverdue = row.billable && row.overdue;

    if (deadlineOverdue || paymentOverdue) overdueCount += 1;
    else if (deadlineBurning) burningCount += 1;
  }

  return { activeProjects, overdueCount, burningCount };
}

type ProjectFilters = {
  q?: string;
  status?: string;
  currency?: string;
  onlyDebt?: boolean;
  tab?: ProjectTab;
  archived?: boolean;
};

export function listProjects(filters: ProjectFilters = {}): ProjectSummary[] {
  let rows = getProjectSummaries();

  if (filters.tab) {
    if (filters.tab === "active") {
      rows = rows.filter((row) => row.project.archivedAt == null);
    } else if (filters.tab === "completed") {
      rows = rows.filter(
        (row) => row.project.archivedAt != null && row.project.archiveReason === "COMPLETED",
      );
    } else {
      rows = rows.filter(
        (row) => row.project.archivedAt != null && row.project.archiveReason !== "COMPLETED",
      );
    }
  } else {
    const wantArchived = filters.archived === true;
    rows = rows.filter((row) => (row.project.archivedAt != null) === wantArchived);
  }

  if (filters.q) {
    rows = rows.filter((row) => matchesProjectQuery(row.project, filters.q!));
  }
  if (filters.status) rows = rows.filter((row) => row.project.status === filters.status);
  if (filters.currency) rows = rows.filter((row) => row.project.currency === filters.currency);
  if (filters.onlyDebt) rows = rows.filter((row) => row.billable && row.debtMinor > 0);

  return rows;
}

export function countProjectTabs(): { active: number; completed: number; archive: number } {
  let active = 0;
  let completed = 0;
  let archive = 0;

  for (const row of getProjectSummaries()) {
    if (row.project.archivedAt == null) active += 1;
    else if (row.project.archiveReason === "COMPLETED") completed += 1;
    else archive += 1;
  }

  return { active, completed, archive };
}

/** Сколько проектов совпало с поисковой строкой q в каждой вкладке (для подсказки при пустом поиске). */
export function countSearchMatchesByTab(q: string): {
  active: number;
  completed: number;
  archive: number;
} {
  if (!q.trim()) return { active: 0, completed: 0, archive: 0 };

  let active = 0;
  let completed = 0;
  let archive = 0;

  for (const row of getProjectSummaries()) {
    if (!matchesProjectQuery(row.project, q)) continue;

    if (row.project.archivedAt == null) active += 1;
    else if (row.project.archiveReason === "COMPLETED") completed += 1;
    else archive += 1;
  }

  return { active, completed, archive };
}

/** Проекты с долгом, которые уже заработаны: от «В работе» и дальше либо завершённые. */
export function listDebtors(): ProjectSummary[] {
  return sortDebtors(
    getProjectSummaries()
      .filter((row) => row.debtMinor > 0)
      .filter((row) =>
        isBillable(row.project.status, row.project.archivedAt, row.project.archiveReason),
      ),
  );
}

type ProjectDetail = {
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
  taxByCurrency: Array<{ currency: string; taxMinor: number }>;
  paymentState: PaymentState;
  billable: boolean;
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
    .orderBy(asc(projectExtras.date), asc(projectExtras.createdAt))
    .all();
  const projectPayments = db
    .select()
    .from(payments)
    .where(eq(payments.projectId, id))
    .orderBy(desc(payments.paidAt), desc(payments.createdAt))
    .all();
  const projectTime = db
    .select()
    .from(timeEntries)
    .where(eq(timeEntries.projectId, id))
    .orderBy(desc(timeEntries.date), desc(timeEntries.createdAt))
    .all();
  const projectRevisions = db
    .select()
    .from(revisions)
    .where(eq(revisions.projectId, id))
    .orderBy(asc(revisions.roundNumber), asc(revisions.createdAt))
    .all();

  const metrics = computeProjectMetrics(project, extras, projectPayments, projectTime, todayISO());

  return {
    project,
    extras,
    payments: projectPayments,
    timeEntries: projectTime,
    revisions: projectRevisions,
    ...metrics,
    taxByCurrency: taxByCurrency(projectPayments, project.entityType),
  };
}
