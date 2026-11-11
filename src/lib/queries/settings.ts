import { db } from "@/lib/db";
import { settings } from "@/lib/db/schema";

export function getSettings(): Record<string, string> {
  const rows = db.select().from(settings).all();
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}
