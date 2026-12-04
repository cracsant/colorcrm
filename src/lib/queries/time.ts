import { db } from "@/lib/db";
import { timeEntries } from "@/lib/db/schema";
import type { Project, TimeEntry } from "@/lib/db/schema";
import { hoursTotal } from "@/lib/derived";
import { getAllProjectsCached } from "./helpers";

export type TimeRow = {
  entry: TimeEntry;
  project: Project | null;
};

export type TimeByProject = {
  projectId: string;
  title: string | null;
  hours: number;
  currency: string | null;
  hourlyEarnedMinor: number | null;
};

export type TimeData = {
  rows: TimeRow[];
  totalHours: number;
  byProject: TimeByProject[];
};

export function getTime(month?: string, projectId?: string): TimeData {
  const entryRows = db.select().from(timeEntries).all();
  const projectRows = getAllProjectsCached();

  const projectsById = new Map(projectRows.map((project) => [project.id, project]));

  const monthEntries = entryRows
    .filter((entry) => !month || entry.date.startsWith(month))
    .sort((a, b) => {
      const dateCmp = b.date.localeCompare(a.date);
      return dateCmp !== 0 ? dateCmp : b.createdAt - a.createdAt;
    });

  const byProjectMap = new Map<
    string,
    { projectId: string; title: string | null; hours: number; project: Project | null }
  >();
  for (const entry of monthEntries) {
    const project = projectsById.get(entry.projectId) ?? null;
    const current = byProjectMap.get(entry.projectId);
    if (current) {
      current.hours += entry.hours;
    } else {
      byProjectMap.set(entry.projectId, {
        projectId: entry.projectId,
        title: project?.title ?? null,
        hours: entry.hours,
        project,
      });
    }
  }

  const byProject: TimeByProject[] = [...byProjectMap.values()]
    .map(({ projectId: id, title, hours, project }) => {
      const isHourly =
        project?.billingType === "HOURLY" &&
        project.hourlyRateMinor != null &&
        project.hourlyRateMinor > 0;
      return {
        projectId: id,
        title,
        hours,
        currency: project?.currency ?? null,
        hourlyEarnedMinor: isHourly ? Math.round(project.hourlyRateMinor! * hours) : null,
      };
    })
    .sort((a, b) => b.hours - a.hours);

  const filtered = projectId
    ? monthEntries.filter((entry) => entry.projectId === projectId)
    : monthEntries;

  const rows = filtered.map((entry) => ({
    entry,
    project: projectsById.get(entry.projectId) ?? null,
  }));

  return {
    rows,
    totalHours: hoursTotal(filtered),
    byProject,
  };
}
