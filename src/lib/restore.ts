import fs from "node:fs";
import path from "node:path";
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
export const SAFETY_PREFIX = "crm-before-restore-";

export type PendingRestore = {
  /** Имя файла копии, из которой восстанавливаем. */
  source: string;
  /** Когда пользователь нажал «Восстановить», Unix ms. */
  requestedAt: number;
};

function markerPath(): string {
  return path.join(getDataDir(), MARKER);
}

function pendingDbPath(): string {
  return path.join(getDataDir(), PENDING_DB);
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

/**
 * Кладёт произвольный проверенный файл `.db` рядом с базой и ставит маркер
 * отложенного восстановления. Существующая база при этом не трогается.
 */
export function requestRestoreFromFile(
  sourcePath: string,
  displayName: string,
): { ok: true } | { ok: false; error: string } {
  if (!fs.existsSync(sourcePath)) return { ok: false, error: "Файл копии не найден" };

  const dataDir = getDataDir();
  fs.mkdirSync(dataDir, { recursive: true });
  const pending = pendingDbPath();
  removeIfExists(`${pending}-wal`);
  removeIfExists(`${pending}-shm`);
  fs.copyFileSync(sourcePath, pending);
  fs.writeFileSync(
    markerPath(),
    JSON.stringify(
      { source: displayName, requestedAt: Date.now() } satisfies PendingRestore,
      null,
      2,
    ),
    "utf8",
  );

  return { ok: true };
}

/**
 * Кладёт копию из папки бэкапов рядом с базой и маркер. Существующая база не трогается.
 */
export function requestRestore(name: string): { ok: true } | { ok: false; error: string } {
  if (!isBackupName(name)) return { ok: false, error: "Неверное имя копии" };

  const source = path.join(getBackupsDir(), name);
  if (!fs.existsSync(source)) return { ok: false, error: "Копия не найдена" };

  return requestRestoreFromFile(source, name);
}

/** Отменяет заказанное восстановление. */
export function cancelRestore(): void {
  removeIfExists(markerPath());
  const pending = pendingDbPath();
  removeIfExists(pending);
  removeIfExists(`${pending}-wal`);
  removeIfExists(`${pending}-shm`);
}

function stamp(): string {
  const iso = new Date().toISOString();
  const date = iso.slice(0, 10);
  const time = iso.slice(11, 23).replace(/[:.]/g, "-");
  return `${date}_${time}`;
}

/**
 * Копия текущей базы через backup API SQLite. Открываем соединение напрямую,
 * чтобы не тянуть за собой модуль `./db`.
 */
async function copyCurrentDatabase(destination: string): Promise<void> {
  const { default: Database } = await import("better-sqlite3");
  const source = new Database(getDbPath(), { readonly: true });
  try {
    await source.backup(destination);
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
    const rows = checkDb.pragma("quick_check") as Array<{ quick_check: string }>;
    return rows.length === 1 && rows[0]?.quick_check === "ok";
  } catch (error) {
    console.error("[ColorCRM] Проверка целостности копии не удалась:", error);
    return false;
  } finally {
    checkDb?.close();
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
    cancelRestore();
    return null;
  }

  const isHealthy = await verifyDatabaseFile(pendingPath);
  if (!isHealthy) {
    console.error(
      `[ColorCRM] Копия ${pending.source} повреждена; восстановление отменено, рабочая база не тронута.`,
    );
    cancelRestore();
    return null;
  }

  const dbPath = getDbPath();
  fs.mkdirSync(getBackupsDir(), { recursive: true });

  if (fs.existsSync(dbPath)) {
    const safety = path.join(getBackupsDir(), `${SAFETY_PREFIX}${stamp()}.db`);
    try {
      await copyCurrentDatabase(safety);
    } catch (error) {
      // Без страховочной копии восстановление не начинаем: иначе одна ошибка
      // в файле копии уничтожит текущие данные.
      console.error("[ColorCRM] Не удалось сделать копию перед восстановлением:", error);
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

    // WAL и SHM от прежней базы нельзя оставлять рядом с новым файлом:
    // SQLite применит их к восстановленной базе и испортит её.
    removeIfExists(`${dbPath}-wal`);
    removeIfExists(`${dbPath}-shm`);
    fs.renameSync(restoringPath, dbPath);
    cancelRestore();
  } catch (error) {
    removeIfExists(restoringPath);
    throw error;
  }

  console.log(`[ColorCRM] База восстановлена из копии ${pending.source}`);
  return pending.source;
}
