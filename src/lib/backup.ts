import fs from "node:fs";
import path from "node:path";
import { formatLocalStamp } from "./dates";
import { getBackupsDir, getDbPath } from "./paths";
import { isBackupName, pruneBackupsInDir, SAFETY_PREFIX } from "./restore";

export { isBackupName };

/**
 * Делает консистентную копию SQLite через встроенный backup API.
 * Возвращает путь к копии или null, если базы ещё нет.
 */
export async function backupDatabase(): Promise<string | null> {
  const dbPath = getDbPath();
  if (dbPath === ":memory:" || !fs.existsSync(dbPath)) return null;

  const dir = getBackupsDir();
  fs.mkdirSync(dir, { recursive: true });

  const destination = path.join(dir, `crm-${formatLocalStamp()}.db`);

  // Заранее создаём пустой файл с правами 0600, чтобы исключить окно 0644 во время backup.
  fs.writeFileSync(destination, "", { mode: 0o600 });
  try {
    fs.chmodSync(destination, 0o600);
  } catch {
    // Файловая система может не поддерживать chmod.
  }

  const { sqlite } = await import("./db");
  await sqlite.backup(destination);
  try {
    fs.chmodSync(destination, 0o600);
  } catch {
    // Файловая система может не поддерживать chmod.
  }
  pruneBackupsInDir(dir);

  return destination;
}

type BackupFile = {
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

  const files: BackupFile[] = [];
  for (const name of fs.readdirSync(dir)) {
    if (!name.startsWith("crm-") || !isBackupName(name)) continue;
    const fullPath = path.join(dir, name);
    try {
      const stat = fs.statSync(fullPath);
      files.push({
        name,
        path: fullPath,
        size: stat.size,
        mtime: stat.mtimeMs,
        safety: name.startsWith(SAFETY_PREFIX),
      });
    } catch {
      // Файл недоступен или удалён между чтением каталога и statSync.
    }
  }

  return files.sort((a, b) => b.mtime - a.mtime);
}

const BACKUP_STALE_MS = 48 * 60 * 60 * 1000;

export function getBackupsOverview(nowMs: number = Date.now()): {
  backups: BackupFile[];
  totalBytes: number;
  latestStale: boolean;
} {
  const backups = listBackups();
  const totalBytes = backups.reduce((sum, item) => sum + item.size, 0);
  const latest = backups[0];
  const latestStale = latest != null && nowMs - latest.mtime > BACKUP_STALE_MS;
  return { backups, totalBytes, latestStale };
}
