import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getDictionary, type Locale } from "@/lib/i18n";
import { getDataDir, getDbPath } from "./paths";
import { requestRestoreFromFile } from "./restore";

/** Потолок загружаемого файла базы: 50 МБ (типичная база колориста < 5 МБ). */
export const MAX_IMPORT_BYTES = 50 * 1024 * 1024;
const MIN_IMPORT_BYTES = 4096;
const STAGING_TTL_MS = 30 * 60 * 1000;
const SQLITE_MAGIC = Buffer.from("SQLite format 3\0", "ascii");

const STAGING_DB = "import-staging.db";
const STAGING_META = "import-staging.json";
const EXPORT_SNAPSHOT_PREFIX = ".export-snapshot-";

export type ImportPreview = {
  token: string;
  filename: string;
  sizeBytes: number;
  projectsCount: number;
  paymentsCount: number;
  timeEntriesCount: number;
  extrasCount: number;
  revisionsCount: number;
  migrationsCount: number;
  knownMigrationsCount: number;
  needsMigration: boolean;
};

type StagingMeta = {
  token: string;
  filename: string;
  sizeBytes: number;
  createdAt: number;
};

function stagingDbPath(): string {
  return path.join(getDataDir(), STAGING_DB);
}

function stagingMetaPath(): string {
  return path.join(getDataDir(), STAGING_META);
}

function removeIfExists(filePath: string): void {
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {
    // Файл уже удалён или недоступен.
  }
}

export function hasSqliteHeader(buffer: Buffer): boolean {
  return (
    buffer.length >= SQLITE_MAGIC.length &&
    buffer.subarray(0, SQLITE_MAGIC.length).equals(SQLITE_MAGIC)
  );
}

function sanitizeDisplayFilename(raw: string): string {
  const base = path.basename(raw || "import.db").trim();
  const cleaned = base.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120);
  if (!cleaned || cleaned === ".db") return "import.db";
  return cleaned.toLowerCase().endsWith(".db") ? cleaned : `${cleaned}.db`;
}

export function getKnownMigrationsCount(
  drizzleDir: string = path.join(process.cwd(), "drizzle"),
): number {
  try {
    const journalPath = path.join(drizzleDir, "meta", "_journal.json");
    if (fs.existsSync(journalPath)) {
      const parsed = JSON.parse(fs.readFileSync(journalPath, "utf8")) as {
        entries?: unknown[];
      };
      if (Array.isArray(parsed.entries) && parsed.entries.length > 0) {
        return parsed.entries.length;
      }
    }
    const sqlFiles = fs
      .readdirSync(/*turbopackIgnore: true*/ drizzleDir)
      .filter((name) => name.endsWith(".sql"));
    return sqlFiles.length;
  } catch {
    return 0;
  }
}

function setRestrictedMode(filePath: string): void {
  try {
    fs.chmodSync(filePath, 0o600);
  } catch {
    // Файловая система может не поддерживать chmod.
  }
}

export function clearImportStaging(): void {
  const dbFile = stagingDbPath();
  removeIfExists(stagingMetaPath());
  removeIfExists(dbFile);
  removeIfExists(`${dbFile}-wal`);
  removeIfExists(`${dbFile}-shm`);
}

/**
 * Подчищает зависшие временные снимки скачивания `.export-snapshot-*`
 * (если сервер остановился посреди стрима). Вызывается только при старте,
 * чтобы не задеть параллельно идущее скачивание базы.
 */
export function clearExportSnapshots(): void {
  const dataDir = getDataDir();
  try {
    if (fs.existsSync(dataDir)) {
      for (const name of fs.readdirSync(dataDir)) {
        if (name.startsWith(EXPORT_SNAPSHOT_PREFIX)) {
          removeIfExists(path.join(dataDir, name));
        }
      }
    }
  } catch {
    // Игнорируем недоступность каталога при очистке.
  }
}

function safeCount(
  db: { prepare: (sql: string) => { get: () => unknown } },
  table: string,
): number {
  const row = db.prepare(`SELECT COUNT(*) AS count FROM "${table}"`).get() as
    { count?: number } | undefined;
  return typeof row?.count === "number" ? row.count : 0;
}

/**
 * Проверяет SQLite-файл в режиме `readonly` (не трогая рабочую БД):
 * - целостность `PRAGMA quick_check`;
 * - наличие таблицы `projects` (подтверждение, что это база ColorCRM);
 * - совместимость версии миграций;
 * - подсчёт записей для предпросмотра пользователю.
 */
async function inspectDatabaseFile(
  filePath: string,
  meta: { token: string; filename: string; sizeBytes: number },
  locale: Locale = "ru",
): Promise<{ ok: true; preview: ImportPreview } | { ok: false; error: string }> {
  const { errors } = getDictionary(locale);
  const { default: Database } = await import("better-sqlite3");
  let checkDb: InstanceType<typeof Database> | null = null;

  try {
    checkDb = new Database(filePath, { readonly: true, fileMustExist: true });
    // Защита при инспекции недоверенного SQLite-файла: запрещаем запись и доверенные схемы.
    checkDb.pragma("query_only = ON");
    checkDb.pragma("trusted_schema = OFF");

    const quickCheck = checkDb.pragma("quick_check") as Array<{ quick_check: string }>;
    if (quickCheck.length !== 1 || quickCheck[0]?.quick_check !== "ok") {
      return { ok: false, error: errors.importCorrupt };
    }

    const tableRows = checkDb
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all() as Array<{ name: string }>;
    const tables = new Set(tableRows.map((row) => row.name));

    if (!tables.has("projects")) {
      return {
        ok: false,
        error: errors.importMissingProjects,
      };
    }

    const projectCols = checkDb.pragma("table_info('projects')") as Array<{ name: string }>;
    const colNames = new Set(projectCols.map((col) => col.name));
    if (!["id", "title", "status", "currency"].every((col) => colNames.has(col))) {
      return {
        ok: false,
        error: errors.importIncompatibleSchema,
      };
    }

    const fkViolations = checkDb.pragma("foreign_key_check") as unknown[];
    if (fkViolations.length > 0) {
      return {
        ok: false,
        error: errors.importFkViolation,
      };
    }

    const knownMigrationsCount = getKnownMigrationsCount();
    const migrationsCount = tables.has("__drizzle_migrations")
      ? safeCount(checkDb, "__drizzle_migrations")
      : 0;

    if (migrationsCount < 1) {
      return {
        ok: false,
        error: errors.importMissingMigrations,
      };
    }

    if (knownMigrationsCount > 0 && migrationsCount > knownMigrationsCount) {
      return {
        ok: false,
        error: errors.importNewerVersion,
      };
    }

    const preview: ImportPreview = {
      token: meta.token,
      filename: meta.filename,
      sizeBytes: meta.sizeBytes,
      projectsCount: safeCount(checkDb, "projects"),
      paymentsCount: tables.has("payments") ? safeCount(checkDb, "payments") : 0,
      timeEntriesCount: tables.has("time_entries") ? safeCount(checkDb, "time_entries") : 0,
      extrasCount: tables.has("project_extras") ? safeCount(checkDb, "project_extras") : 0,
      revisionsCount: tables.has("revisions") ? safeCount(checkDb, "revisions") : 0,
      migrationsCount,
      knownMigrationsCount,
      needsMigration: knownMigrationsCount > 0 && migrationsCount < knownMigrationsCount,
    };

    return { ok: true, preview };
  } catch {
    return {
      ok: false,
      error: errors.importOpenFailed,
    };
  } finally {
    checkDb?.close();
    // Readonly-открытие WAL-файла могло создать -shm/-wal рядом с staging — подчистим.
    removeIfExists(`${filePath}-wal`);
    removeIfExists(`${filePath}-shm`);
  }
}

/**
 * Шаг 1 импорта: валидирует загруженный `.db`, сохраняет его в staging и возвращает превью.
 * Рабочая база на этом шаге не изменяется.
 */
export async function stageUploadedDatabase(
  buffer: Buffer,
  originalFilename: string,
  locale: Locale = "ru",
): Promise<{ ok: true; preview: ImportPreview } | { ok: false; error: string }> {
  const { errors } = getDictionary(locale);

  if (!originalFilename || !originalFilename.trim().toLowerCase().endsWith(".db")) {
    return { ok: false, error: errors.importNeedDbExt };
  }

  if (buffer.length < MIN_IMPORT_BYTES) {
    return { ok: false, error: errors.importTooSmall };
  }

  if (buffer.length > MAX_IMPORT_BYTES) {
    return {
      ok: false,
      error: errors.importExceedsMax(Math.round(MAX_IMPORT_BYTES / (1024 * 1024))),
    };
  }

  if (!hasSqliteHeader(buffer)) {
    return {
      ok: false,
      error: errors.importNotSqlite,
    };
  }

  const dataDir = getDataDir();
  fs.mkdirSync(dataDir, { recursive: true });
  clearImportStaging();

  const dbFile = stagingDbPath();
  const filename = sanitizeDisplayFilename(originalFilename);
  const token = crypto.randomBytes(16).toString("hex");

  fs.writeFileSync(dbFile, buffer, { mode: 0o600 });
  setRestrictedMode(dbFile);

  const inspection = await inspectDatabaseFile(
    dbFile,
    {
      token,
      filename,
      sizeBytes: buffer.length,
    },
    locale,
  );

  if (!inspection.ok) {
    clearImportStaging();
    return inspection;
  }

  const meta: StagingMeta = {
    token,
    filename,
    sizeBytes: buffer.length,
    createdAt: Date.now(),
  };
  fs.writeFileSync(stagingMetaPath(), JSON.stringify(meta, null, 2), {
    encoding: "utf8",
    mode: 0o600,
  });
  setRestrictedMode(stagingMetaPath());

  return inspection;
}

/**
 * Шаг 2 импорта: переносит проверенный staging-файл в очередь отложенного восстановления
 * (`restore-pending.db` + `restore-request.json`) и очищает staging.
 */
export function commitStagedImport(
  token: string,
  now: number = Date.now(),
  locale: Locale = "ru",
): { ok: true; source: string } | { ok: false; error: string } {
  const { errors } = getDictionary(locale);
  if (!token) return { ok: false, error: errors.importReupload };

  let meta: StagingMeta;
  try {
    meta = JSON.parse(fs.readFileSync(stagingMetaPath(), "utf8")) as StagingMeta;
  } catch {
    clearImportStaging();
    return { ok: false, error: errors.importStagingMissing };
  }

  const dbFile = stagingDbPath();
  if (!meta?.token || !fs.existsSync(dbFile)) {
    clearImportStaging();
    return { ok: false, error: errors.importStagingMissing };
  }

  if (now - meta.createdAt > STAGING_TTL_MS) {
    clearImportStaging();
    return { ok: false, error: errors.importStagingExpired };
  }

  const a = Buffer.from(token, "utf8");
  const b = Buffer.from(meta.token, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, error: errors.importStagingOutdated };
  }

  const displayName = `${errors.importLabelPrefix}${meta.filename}`;
  const result = requestRestoreFromFile(dbFile, displayName, locale);
  clearImportStaging();

  if (!result.ok) return result;
  return { ok: true, source: displayName };
}

/**
 * Снимает консистентный однофайловый снимок текущей базы через SQLite backup API
 * во временный файл внутри `getDataDir()` с правами `0600` (не попадает в общий `/tmp`,
 * WAL гарантированно включён в снимок).
 */
export async function createLiveDatabaseSnapshot(): Promise<{
  filePath: string;
  cleanup: () => void;
} | null> {
  const dbPath = getDbPath();
  if (dbPath === ":memory:" || !fs.existsSync(dbPath)) return null;

  const dataDir = getDataDir();
  fs.mkdirSync(dataDir, { recursive: true });
  const tmpPath = path.join(dataDir, `${EXPORT_SNAPSHOT_PREFIX}${crypto.randomUUID()}.db`);

  // Заранее создаём файл с правами 0600, чтобы исключить окно world-readable во время backup.
  fs.writeFileSync(tmpPath, "", { mode: 0o600 });
  setRestrictedMode(tmpPath);

  const cleanup = () => {
    removeIfExists(tmpPath);
    removeIfExists(`${tmpPath}-wal`);
    removeIfExists(`${tmpPath}-shm`);
  };

  try {
    const { sqlite } = await import("./db");
    await sqlite.backup(tmpPath);
    setRestrictedMode(tmpPath);
  } catch (error) {
    cleanup();
    throw error;
  }

  return { filePath: tmpPath, cleanup };
}
