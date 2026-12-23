import fs from "node:fs";
import path from "node:path";
import { getDictionary, type Locale } from "@/lib/i18n";
import { formatLocalStamp } from "./dates";
import { getBackupsDir, getDataDir, getDbPath } from "./paths";

/**
 * Восстановление из бэкапа выполняется на следующем запуске, а не на живой базе.
 *
 * Причина: подменить файл под открытым соединением SQLite нельзя, а закрывать
 * соединение в работающем сервере — значит оставить приложение без базы до
 * перезапуска. Поэтому интерфейс только «заказывает» восстановление: копирует
 * выбранный бэкап в `data\restore-pending.db` и кладёт маркер. При следующем
 * старте `instrumentation.ts` доводит дело до конца — до открытия базы.
 *
 * Модуль намеренно не импортирует `./db`: любое обращение к нему открыло бы
 * соединение с базой, которую мы собираемся заменить.
 */

const PENDING_DB = "restore-pending.db";
const MARKER = "restore-request.json";
const RESULT_FILE = "restore-result.json";
const RESULT_TTL_MS = 24 * 60 * 60 * 1000;
export const SAFETY_PREFIX = "crm-before-restore-";
const MAX_BACKUPS = 30;
/** Копии «до восстановления» нужны редко и только на случай отката. */
const MAX_SAFETY_BACKUPS = 5;

type PendingRestore = {
  /** Имя файла копии, из которой восстанавливаем. */
  source: string;
  /** Когда пользователь нажал «Восстановить», Unix ms. */
  requestedAt: number;
};

type RestoreErrorCode = "pending_missing" | "corrupt" | "safety_backup_failed" | "replace_failed";

export type RestoreResult = {
  ok: boolean;
  source: string;
  errorCode?: RestoreErrorCode;
  error?: string;
  finishedAt: number;
};

function markerPath(): string {
  return path.join(getDataDir(), MARKER);
}

function pendingDbPath(): string {
  return path.join(getDataDir(), PENDING_DB);
}

function resultPath(): string {
  return path.join(getDataDir(), RESULT_FILE);
}

function setRestrictedMode(filePath: string): void {
  try {
    fs.chmodSync(filePath, 0o600);
  } catch {
    // Файловая система может не поддерживать chmod.
  }
}

function removeIfExists(filePath: string): void {
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {
    // Файл занят или уже удалён — на решение это не влияет.
  }
}

/**
 * Принимает имена вида `crm-2026-11-11T10-54-27.db` и `crm-2026-11-11_10-54-27-123.db`:
 * никаких путей из запроса.
 */
export function isBackupName(name: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9._-]*\.db$/.test(name) && !name.includes("..");
}

/** Оставляет последние `MAX_BACKUPS` обычных копий и `MAX_SAFETY_BACKUPS` страховочных. */
export function pruneBackupsInDir(dir: string): void {
  if (!fs.existsSync(dir)) return;
  const files = fs.readdirSync(dir).filter((name) => name.startsWith("crm-") && isBackupName(name));

  const regular = files.filter((name) => !name.startsWith(SAFETY_PREFIX)).sort();
  const safety = files.filter((name) => name.startsWith(SAFETY_PREFIX)).sort();

  const remove = (names: string[], keep: number) => {
    const excess = names.length - keep;
    if (excess <= 0) return;
    for (const name of names.slice(0, excess)) {
      removeIfExists(path.join(dir, name));
    }
  };

  remove(regular, MAX_BACKUPS);
  remove(safety, MAX_SAFETY_BACKUPS);
}

export function getPendingRestore(): PendingRestore | null {
  try {
    const raw = fs.readFileSync(markerPath(), "utf8");
    const parsed = JSON.parse(raw) as PendingRestore;
    if (!parsed?.source || typeof parsed.requestedAt !== "number") return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeRestoreResult(result: RestoreResult): void {
  try {
    fs.mkdirSync(getDataDir(), { recursive: true });
    const target = resultPath();
    fs.writeFileSync(target, JSON.stringify(result, null, 2), { encoding: "utf8", mode: 0o600 });
    setRestrictedMode(target);
  } catch (error) {
    console.error("[ColorCRM] Не удалось записать статус восстановления:", error);
  }
}

export function getRestoreResult(now: number = Date.now()): RestoreResult | null {
  try {
    const raw = fs.readFileSync(resultPath(), "utf8");
    const parsed = JSON.parse(raw) as RestoreResult;
    if (
      !parsed?.source ||
      typeof parsed.ok !== "boolean" ||
      typeof parsed.finishedAt !== "number"
    ) {
      return null;
    }
    if (now - parsed.finishedAt > RESULT_TTL_MS) {
      clearRestoreResult();
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearRestoreResult(): void {
  removeIfExists(resultPath());
}

/**
 * Кладёт произвольный проверенный файл `.db` рядом с базой и ставит маркер
 * отложенного восстановления. Существующая база при этом не трогается.
 */
export function requestRestoreFromFile(
  sourcePath: string,
  displayName: string,
  locale: Locale = "ru",
): { ok: true } | { ok: false; error: string } {
  if (!fs.existsSync(sourcePath)) {
    return { ok: false, error: getDictionary(locale).errors.backupFileNotFound };
  }

  const dataDir = getDataDir();
  fs.mkdirSync(dataDir, { recursive: true });
  const pending = pendingDbPath();
  removeIfExists(`${pending}-wal`);
  removeIfExists(`${pending}-shm`);
  fs.copyFileSync(sourcePath, pending);
  setRestrictedMode(pending);
  fs.writeFileSync(
    markerPath(),
    JSON.stringify(
      { source: displayName, requestedAt: Date.now() } satisfies PendingRestore,
      null,
      2,
    ),
    { encoding: "utf8", mode: 0o600 },
  );
  setRestrictedMode(markerPath());

  return { ok: true };
}

/**
 * Кладёт копию из папки бэкапов рядом с базой и маркер. Существующая база не трогается.
 */
export function requestRestore(
  name: string,
  locale: Locale = "ru",
): { ok: true } | { ok: false; error: string } {
  const { errors } = getDictionary(locale);
  if (!isBackupName(name)) return { ok: false, error: errors.backupInvalidName };

  const source = path.join(getBackupsDir(), name);
  if (!fs.existsSync(source)) return { ok: false, error: errors.backupNotFound };

  return requestRestoreFromFile(source, name, locale);
}

/** Отменяет заказанное восстановление. */
export function cancelRestore(): void {
  removeIfExists(markerPath());
  const pending = pendingDbPath();
  removeIfExists(pending);
  removeIfExists(`${pending}-wal`);
  removeIfExists(`${pending}-shm`);
}

/**
 * Копия текущей базы через backup API SQLite. Открываем соединение в обычном режиме
 * (с busy_timeout), чтобы корректно обработать незакрытый WAL после сбоя, но не тянем `./db`.
 */
async function copyCurrentDatabase(destination: string): Promise<void> {
  const { default: Database } = await import("better-sqlite3");
  fs.writeFileSync(destination, "", { mode: 0o600 });
  setRestrictedMode(destination);
  const source = new Database(getDbPath(), { fileMustExist: true });
  try {
    source.pragma("busy_timeout = 5000");
    await source.backup(destination);
    setRestrictedMode(destination);
  } finally {
    source.close();
  }
}

/** Проверяет целостность файла восстановления до подмены рабочей базы. */
async function verifyDatabaseFile(filePath: string): Promise<boolean> {
  const { default: Database } = await import("better-sqlite3");
  let checkDb: InstanceType<typeof Database> | null = null;
  try {
    checkDb = new Database(filePath, { readonly: true, fileMustExist: true });
    checkDb.pragma("query_only = ON");
    checkDb.pragma("trusted_schema = OFF");
    const rows = checkDb.pragma("quick_check") as Array<{ quick_check: string }>;
    return rows.length === 1 && rows[0]?.quick_check === "ok";
  } catch (error) {
    console.error("[ColorCRM] Проверка целостности копии не удалась:", error);
    return false;
  } finally {
    checkDb?.close();
    removeIfExists(`${filePath}-wal`);
    removeIfExists(`${filePath}-shm`);
  }
}

/**
 * Выполняется при старте, до открытия базы. Возвращает имя источника,
 * если восстановление произошло, иначе null.
 */
export async function applyPendingRestore(): Promise<string | null> {
  const pending = getPendingRestore();
  if (!pending) return null;

  const pendingPath = pendingDbPath();
  if (!fs.existsSync(pendingPath)) {
    writeRestoreResult({
      ok: false,
      source: pending.source,
      errorCode: "pending_missing",
      error: "Файл отложенного восстановления не найден",
      finishedAt: Date.now(),
    });
    cancelRestore();
    return null;
  }

  const isHealthy = await verifyDatabaseFile(pendingPath);
  if (!isHealthy) {
    console.error(
      `[ColorCRM] Копия ${pending.source} повреждена; восстановление отменено, рабочая база не тронута.`,
    );
    writeRestoreResult({
      ok: false,
      source: pending.source,
      errorCode: "corrupt",
      error: "Копия повреждена — проверка целостности SQLite не пройдена",
      finishedAt: Date.now(),
    });
    cancelRestore();
    return null;
  }

  const dbPath = getDbPath();
  const backupsDir = getBackupsDir();
  fs.mkdirSync(backupsDir, { recursive: true });

  if (fs.existsSync(dbPath)) {
    const safety = path.join(backupsDir, `${SAFETY_PREFIX}${formatLocalStamp()}.db`);
    try {
      await copyCurrentDatabase(safety);
      pruneBackupsInDir(backupsDir);
    } catch (error) {
      // Без страховочной копии восстановление не начинаем: иначе одна ошибка
      // в файле копии уничтожит текущие данные.
      console.error("[ColorCRM] Не удалось сделать копию перед восстановлением:", error);
      writeRestoreResult({
        ok: false,
        source: pending.source,
        errorCode: "safety_backup_failed",
        error: "Не удалось сохранить страховочную копию текущей базы",
        finishedAt: Date.now(),
      });
      cancelRestore();
      return null;
    }
  }

  // Сначала копируем во временный файл рядом с базой, и только затем
  // атомарно заменяем целевой файл: при сбое копирования рабочая БД цела.
  const restoringPath = `${dbPath}.restoring`;
  removeIfExists(restoringPath);

  try {
    fs.copyFileSync(pendingPath, restoringPath);
    setRestrictedMode(restoringPath);

    // WAL и SHM от прежней базы нельзя оставлять рядом с новым файлом:
    // SQLite применит их к восстановленной базе и испортит её.
    removeIfExists(`${dbPath}-wal`);
    removeIfExists(`${dbPath}-shm`);
    fs.renameSync(restoringPath, dbPath);
    setRestrictedMode(dbPath);
    cancelRestore();
  } catch (error) {
    removeIfExists(restoringPath);
    writeRestoreResult({
      ok: false,
      source: pending.source,
      errorCode: "replace_failed",
      error: "Не удалось заменить файл базы данных",
      finishedAt: Date.now(),
    });
    throw error;
  }

  writeRestoreResult({
    ok: true,
    source: pending.source,
    finishedAt: Date.now(),
  });
  console.log(`[ColorCRM] База восстановлена из копии ${pending.source}`);
  return pending.source;
}
