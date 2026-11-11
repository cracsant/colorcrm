import path from "node:path";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { db, sqlite } from "./index";

/**
 * Миграции применяются с отключённой проверкой внешних ключей.
 * Пересборка таблицы (SQLite не умеет DROP COLUMN с FK) требует удалить
 * родительскую таблицу — при включённых FK это падает. PRAGMA нельзя менять
 * внутри транзакции, поэтому выключаем до migrate() и включаем после.
 */
export function runMigrations(): void {
  const migrationsFolder = path.join(process.cwd(), "drizzle");

  sqlite.pragma("foreign_keys = OFF");
  try {
    migrate(db, { migrationsFolder });
  } finally {
    sqlite.pragma("foreign_keys = ON");
  }

  const violations = sqlite.pragma("foreign_key_check") as unknown[];
  if (violations.length > 0) {
    console.error("[ColorCRM] Нарушения внешних ключей после миграций:", violations);
  }
}
