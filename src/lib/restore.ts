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

/** Только имена вида `crm-2026-11-11T10-54-27.db`: никаких путей из запроса. */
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
 * Кладёт копию рядом с базой и маркер. Существующая база не трогается.
 */
export function requestRestore(name: string): { ok: true } | { ok: false; error: string } {
  if (!isBackupName(name)) return { ok: false, error: "Неверное имя копии" };

  const source = path.join(getBackupsDir(), name);
  if (!fs.existsSync(source)) return { ok: false, error: "Копия не найдена" };

  const dataDir = getDataDir();
  fs.mkdirSync(dataDir, { recursive: true });
  fs.copyFileSync(source, pendingDbPath());
  fs.writeFileSync(
    markerPath(),
    JSON.stringify({ source: name, requestedAt: Date.now() } satisfies PendingRestore, null, 2),
    "utf8",
  );

  return { ok: true };
}

/** Отменяет заказанное восстановление. */
export function cancelRestore(): void {
  removeIfExists(markerPath());
  removeIfExists(pendingDbPath());
}

function stamp(): string {
  return new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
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

  // WAL и SHM от прежней базы нельзя оставлять рядом с новым файлом:
  // SQLite применит их к восстановленной базе и испортит её.
  removeIfExists(`${dbPath}-wal`);
  removeIfExists(`${dbPath}-shm`);
  removeIfExists(dbPath);

  fs.copyFileSync(pendingPath, dbPath);
  cancelRestore();

  console.log(`[ColorCRM] База восстановлена из копии ${pending.source}`);
  return pending.source;
}
