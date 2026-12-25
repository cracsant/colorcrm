import { cache } from "react";
import { desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { payments, projectExtras, projects, timeEntries } from "@/lib/db/schema";
import type { Payment, Project, ProjectExtra, TimeEntry } from "@/lib/db/schema";

export const getAllProjectsCached = cache((): Project[] =>
  db.select().from(projects).orderBy(desc(projects.updatedAt)).all(),
);

export const getAllPaymentsCached = cache((): Payment[] => db.select().from(payments).all());

export const getAllExtrasCached = cache((): ProjectExtra[] =>
  db.select().from(projectExtras).all(),
);

export const getAllTimeEntriesCached = cache((): TimeEntry[] =>
  db.select().from(timeEntries).all(),
);

export function groupBy<T>(rows: T[], key: (row: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const group = key(row);
    const list = map.get(group);
    if (list) list.push(row);
    else map.set(group, [row]);
  }
  return map;
}
