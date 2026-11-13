import fs from "node:fs";
import path from "node:path";
import { getBackupsDir, getDbPath } from "./paths";
import { SAFETY_PREFIX } from "./restore";

const MAX_BACKUPS = 30;
/** Копии «до восстановления» нужны редко и только на случай отката. */
const MAX_SAFETY_BACKUPS = 5;

function stamp(): string {
  return new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
}

/**
 * Делает консистентную копию SQLite через встроенный backup API.
 * Возвращает путь к копии или null, если базы ещё нет.
 */
export async function backupDatabase(): Promise<string | null> {
  const dbPath = getDbPath();
  if (dbPath === ":memory:" || !fs.existsSync(dbPath)) return null;

  const dir = getBackupsDir();
  fs.mkdirSync(dir, { recursive: true });

  const destination = path.join(dir, `crm-${stamp()}.db`);

  const { sqlite } = await import("./db");
  await sqlite.backup(destination);
  pruneBackups(dir);

  return destination;
}

export type BackupFile = {
  name: string;
  path: string;
  size: number;
  mtime: number;
  /** Копия, снятая автоматически перед восстановлением, — не для восстановления. */
  safety: boolean;
};

export function listBackups(): BackupFile[] {
  const dir = getBackupsDir();
  if (!fs.existsSync(dir)) return [];

  return fs
    .readdirSync(dir)
    .filter((name) => name.startsWith("crm-") && name.endsWith(".db"))
    .map((name) => {
      const fullPath = path.join(dir, name);
      const stat = fs.statSync(fullPath);
      return {
        name,
        path: fullPath,
        size: stat.size,
        mtime: stat.mtimeMs,
        safety: name.startsWith(SAFETY_PREFIX),
      };
    })
    .sort((a, b) => b.mtime - a.mtime);
}

/** Оставляет последние `MAX_BACKUPS` обычных копий и `MAX_SAFETY_BACKUPS` страховочных. */
function pruneBackups(dir: string): void {
  const files = fs
    .readdirSync(dir)
    .filter((name) => name.startsWith("crm-") && name.endsWith(".db"));

  const regular = files.filter((name) => !name.startsWith(SAFETY_PREFIX)).sort();
  const safety = files.filter((name) => name.startsWith(SAFETY_PREFIX)).sort();

  const remove = (names: string[], keep: number) => {
    const excess = names.length - keep;
    if (excess <= 0) return;
    for (const name of names.slice(0, excess)) {
      try {
        fs.unlinkSync(path.join(dir, name));
      } catch {
        // Файл занят — удалим в следующий раз.
      }
    }
  };

  remove(regular, MAX_BACKUPS);
  remove(safety, MAX_SAFETY_BACKUPS);
}
