import { db } from "@/lib/db";
import { clients, projects, timeEntries } from "@/lib/db/schema";
import type { Client, Project, TimeEntry } from "@/lib/db/schema";

export type TimeRow = {
  entry: TimeEntry;
  project: Project | null;
  client: Client | null;
};

export type TimeData = {
  rows: TimeRow[];
  totalDays: number;
  byProject: { projectId: string; title: string; days: number }[];
};

export function getTime(month?: string): TimeData {
  const entryRows = db.select().from(timeEntries).all();
  const projectRows = db.select().from(projects).all();
  const clientRows = db.select().from(clients).all();

  const projectsById = new Map(projectRows.map((project) => [project.id, project]));
  const clientsById = new Map(clientRows.map((client) => [client.id, client]));

  const filtered = entryRows
    .filter((entry) => !month || entry.date.startsWith(month))
    .sort((a, b) => b.date.localeCompare(a.date));

  const rows = filtered.map((entry) => {
    const project = projectsById.get(entry.projectId) ?? null;
    return {
      entry,
      project,
      client: project ? (clientsById.get(project.clientId) ?? null) : null,
    };
  });

  const byProjectMap = new Map<string, { projectId: string; title: string; days: number }>();
  for (const entry of filtered) {
    const project = projectsById.get(entry.projectId);
    const current = byProjectMap.get(entry.projectId);
    if (current) current.days += entry.days;
    else
      byProjectMap.set(entry.projectId, {
        projectId: entry.projectId,
        title: project?.title ?? "Без проекта",
        days: entry.days,
      });
  }

  return {
    rows,
    totalDays: filtered.reduce((sum, entry) => sum + entry.days, 0),
    byProject: [...byProjectMap.values()].sort((a, b) => b.days - a.days),
  };
}
