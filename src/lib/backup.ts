import fs from "node:fs";
import path from "node:path";
import { getBackupsDir, getDbPath } from "./paths";

const MAX_BACKUPS = 30;

/**
 * Делает консистентную копию SQLite через встроенный backup API.
 * Возвращает путь к копии или null, если базы ещё нет.
 */
export async function backupDatabase(): Promise<string | null> {
  const dbPath = getDbPath();
  if (dbPath === ":memory:" || !fs.existsSync(dbPath)) return null;

  const dir = getBackupsDir();
  fs.mkdirSync(dir, { recursive: true });

  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const destination = path.join(dir, `crm-${stamp}.db`);

  const { sqlite } = await import("./db");
  await sqlite.backup(destination);
  pruneBackups(dir);

  return destination;
}

export function listBackups(): { name: string; path: string; size: number; mtime: number }[] {
  const dir = getBackupsDir();
  if (!fs.existsSync(dir)) return [];

  return fs
    .readdirSync(dir)
    .filter((name) => name.startsWith("crm-") && name.endsWith(".db"))
    .map((name) => {
      const fullPath = path.join(dir, name);
      const stat = fs.statSync(fullPath);
      return { name, path: fullPath, size: stat.size, mtime: stat.mtimeMs };
    })
    .sort((a, b) => b.mtime - a.mtime);
}

function pruneBackups(dir: string): void {
  const files = fs
    .readdirSync(dir)
    .filter((name) => name.startsWith("crm-") && name.endsWith(".db"))
    .sort();

  const excess = files.length - MAX_BACKUPS;
  if (excess <= 0) return;

  for (const name of files.slice(0, excess)) {
    fs.unlinkSync(path.join(dir, name));
  }
}
