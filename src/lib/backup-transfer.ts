import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getDataDir, getDbPath } from "./paths";
import { requestRestoreFromFile } from "./restore";

/** Потолок загружаемого файла базы: 50 МБ (типичная база колориста < 5 МБ). */
export const MAX_IMPORT_BYTES = 50 * 1024 * 1024;
const MIN_IMPORT_BYTES = 4096;
const STAGING_TTL_MS = 30 * 60 * 1000;
const SQLITE_MAGIC = Buffer.from("SQLite format 3\0", "ascii");

const STAGING_DB = "import-staging.db";
const STAGING_META = "import-staging.json";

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
    const sqlFiles = fs.readdirSync(drizzleDir).filter((name) => name.endsWith(".sql"));
    return sqlFiles.length;
  } catch {
    return 0;
  }
}

export function clearImportStaging(): void {
  const dbFile = stagingDbPath();
  removeIfExists(stagingMetaPath());
  removeIfExists(dbFile);
  removeIfExists(`${dbFile}-wal`);
  removeIfExists(`${dbFile}-shm`);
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
): Promise<{ ok: true; preview: ImportPreview } | { ok: false; error: string }> {
  const { default: Database } = await import("better-sqlite3");
  let checkDb: InstanceType<typeof Database> | null = null;

  try {
    checkDb = new Database(filePath, { readonly: true, fileMustExist: true });

    const quickCheck = checkDb.pragma("quick_check") as Array<{ quick_check: string }>;
    if (quickCheck.length !== 1 || quickCheck[0]?.quick_check !== "ok") {
      return { ok: false, error: "Файл базы повреждён (проверка целостности SQLite не пройдена)" };
    }

    const tableRows = checkDb
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all() as Array<{ name: string }>;
    const tables = new Set(tableRows.map((row) => row.name));

    if (!tables.has("projects")) {
      return {
        ok: false,
        error: "Это не база ColorCRM: в файле отсутствует таблица проектов",
      };
    }

    const projectCols = checkDb.pragma("table_info('projects')") as Array<{ name: string }>;
    const colNames = new Set(projectCols.map((col) => col.name));
    if (!["id", "title", "status", "currency"].every((col) => colNames.has(col))) {
      return {
        ok: false,
        error: "Структура таблицы проектов несовместима с ColorCRM",
      };
    }

    const fkViolations = checkDb.pragma("foreign_key_check") as unknown[];
    if (fkViolations.length > 0) {
      return {
        ok: false,
        error: "В загруженной базе нарушена целостность связей (foreign_key_check)",
      };
    }

    const knownMigrationsCount = getKnownMigrationsCount();
    const migrationsCount = tables.has("__drizzle_migrations")
      ? safeCount(checkDb, "__drizzle_migrations")
      : 0;

    if (migrationsCount < 1) {
      return {
        ok: false,
        error: "Это не база ColorCRM: отсутствует журнал миграций схемы",
      };
    }

    if (knownMigrationsCount > 0 && migrationsCount > knownMigrationsCount) {
      return {
        ok: false,
        error:
          "Эта база создана более новой версией ColorCRM. Сначала обновите Docker-образ, затем повторите импорт.",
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
      error: "Не удалось прочитать файл как базу SQLite. Выберите корректный файл .db.",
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
): Promise<{ ok: true; preview: ImportPreview } | { ok: false; error: string }> {
  if (!originalFilename || !originalFilename.trim().toLowerCase().endsWith(".db")) {
    return { ok: false, error: "Нужен файл базы SQLite с расширением .db" };
  }

  if (buffer.length < MIN_IMPORT_BYTES) {
    return { ok: false, error: "Файл слишком мал и не похож на базу ColorCRM" };
  }

  if (buffer.length > MAX_IMPORT_BYTES) {
    return {
      ok: false,
      error: `Файл превышает максимальный размер (${Math.round(MAX_IMPORT_BYTES / (1024 * 1024))} МБ)`,
    };
  }

  if (!hasSqliteHeader(buffer)) {
    return {
      ok: false,
      error: "Неверный формат файла: это не база данных SQLite",
    };
  }

  const dataDir = getDataDir();
  fs.mkdirSync(dataDir, { recursive: true });
  clearImportStaging();

  const dbFile = stagingDbPath();
  const filename = sanitizeDisplayFilename(originalFilename);
  const token = crypto.randomBytes(16).toString("hex");

  fs.writeFileSync(dbFile, buffer, { mode: 0o600 });
  try {
    fs.chmodSync(dbFile, 0o600);
  } catch {
    // ignore
  }

  const inspection = await inspectDatabaseFile(dbFile, {
    token,
    filename,
    sizeBytes: buffer.length,
  });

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

  return inspection;
}

/**
 * Шаг 2 импорта: переносит проверенный staging-файл в очередь отложенного восстановления
 * (`restore-pending.db` + `restore-request.json`) и очищает staging.
 */
export function commitStagedImport(
  token: string,
  now: number = Date.now(),
): { ok: true; source: string } | { ok: false; error: string } {
  if (!token) return { ok: false, error: "Загрузите файл базы заново" };

  let meta: StagingMeta;
  try {
    meta = JSON.parse(fs.readFileSync(stagingMetaPath(), "utf8")) as StagingMeta;
  } catch {
    clearImportStaging();
    return { ok: false, error: "Загруженный файл не найден — выберите его заново" };
  }

  const dbFile = stagingDbPath();
  if (!meta?.token || !fs.existsSync(dbFile)) {
    clearImportStaging();
    return { ok: false, error: "Загруженный файл не найден — выберите его заново" };
  }

  if (now - meta.createdAt > STAGING_TTL_MS) {
    clearImportStaging();
    return { ok: false, error: "Время ожидания подтверждения истекло — загрузите файл заново" };
  }

  const a = Buffer.from(token, "utf8");
  const b = Buffer.from(meta.token, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, error: "Файл устарел — загрузите его заново" };
  }

  const displayName = `импорт: ${meta.filename}`;
  const result = requestRestoreFromFile(dbFile, displayName);
  clearImportStaging();

  if (!result.ok) return result;
  return { ok: true, source: displayName };
}

/**
 * Снимает консистентный однофайловый снимок текущей базы через SQLite backup API
 * во временный файл (WAL гарантированно включён в снимок).
 */
export async function createLiveDatabaseSnapshot(): Promise<{
  filePath: string;
  cleanup: () => void;
} | null> {
  const dbPath = getDbPath();
  if (dbPath === ":memory:" || !fs.existsSync(dbPath)) return null;

  const tmpPath = path.join(os.tmpdir(), `colorcrm-export-${crypto.randomUUID()}.db`);
  const { sqlite } = await import("./db");
  await sqlite.backup(tmpPath);

  const cleanup = () => {
    removeIfExists(tmpPath);
    removeIfExists(`${tmpPath}-wal`);
    removeIfExists(`${tmpPath}-shm`);
  };

  return { filePath: tmpPath, cleanup };
}
