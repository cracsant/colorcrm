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

export const sqlite = connection.sqlite;
export const db = connection.db;
export { schema };
