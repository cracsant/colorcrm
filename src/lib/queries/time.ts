import { db } from "@/lib/db";
import { projects, timeEntries } from "@/lib/db/schema";
import type { Project, TimeEntry } from "@/lib/db/schema";

export type TimeRow = {
  entry: TimeEntry;
  project: Project | null;
};

export type TimeData = {
  rows: TimeRow[];
  totalHours: number;
  byProject: { projectId: string; title: string; hours: number }[];
};

export function getTime(month?: string): TimeData {
  const entryRows = db.select().from(timeEntries).all();
  const projectRows = db.select().from(projects).all();

  const projectsById = new Map(projectRows.map((project) => [project.id, project]));

  const filtered = entryRows
    .filter((entry) => !month || entry.date.startsWith(month))
    .sort((a, b) => b.date.localeCompare(a.date));

  const rows = filtered.map((entry) => ({
    entry,
    project: projectsById.get(entry.projectId) ?? null,
  }));

  const byProjectMap = new Map<string, { projectId: string; title: string; hours: number }>();
  for (const entry of filtered) {
    const project = projectsById.get(entry.projectId);
    const current = byProjectMap.get(entry.projectId);
    if (current) current.hours += entry.hours;
    else
      byProjectMap.set(entry.projectId, {
        projectId: entry.projectId,
        title: project?.title ?? "Без проекта",
        hours: entry.hours,
      });
  }

  return {
    rows,
    totalHours: filtered.reduce((sum, entry) => sum + entry.hours, 0),
    byProject: [...byProjectMap.values()].sort((a, b) => b.hours - a.hours),
  };
}
