import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { getDbPath } from "../paths";
import * as schema from "./schema";

type Connection = {
  sqlite: Database.Database;
  db: BetterSQLite3Database<typeof schema>;
};

function createConnection(): Connection {
  const dbPath = getDbPath();

  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const sqlite = new Database(dbPath);
  if (dbPath !== ":memory:") {
    try {
      fs.chmodSync(dbPath, 0o600);
    } catch {
      // Файловая система может не поддерживать chmod.
    }
  }
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");

  return {
    sqlite,
    db: drizzle(sqlite, { schema }),
  };
}

const globalForDb = globalThis as unknown as { __crmConnection?: Connection };

const connection = globalForDb.__crmConnection ?? createConnection();
globalForDb.__crmConnection = connection;

/**
 * Сбрасывает WAL в основной файл базы, не закрывая соединение.
 * Безопасно вызывать при получении SIGTERM/SIGINT до окончания активных запросов.
 */
export function checkpointDatabaseSafely(): void {
  const active = globalForDb.__crmConnection;
  if (!active || !active.sqlite.open) return;
  try {
    active.sqlite.pragma("wal_checkpoint(TRUNCATE)");
  } catch (error) {
    console.error("[ColorCRM] Ошибка wal_checkpoint:", error);
  }
}

/**
 * Делает финальный `wal_checkpoint(TRUNCATE)` и закрывает соединение SQLite.
 * Идемпотентна: повторный вызов ничего не делает.
 */
export function closeDatabaseSafely(): void {
  const active = globalForDb.__crmConnection;
  if (!active) return;
  globalForDb.__crmConnection = undefined;
  if (!active.sqlite.open) return;

  try {
    active.sqlite.pragma("wal_checkpoint(TRUNCATE)");
  } catch (error) {
    console.error("[ColorCRM] Ошибка wal_checkpoint перед закрытием:", error);
  }

  try {
    active.sqlite.close();
  } catch (error) {
    console.error("[ColorCRM] Ошибка закрытия базы данных:", error);
  }
}

export const sqlite = connection.sqlite;
export const db = connection.db;
export { schema };
