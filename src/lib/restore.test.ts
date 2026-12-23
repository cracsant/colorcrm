import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "./db/schema";
import {
  applyPendingRestore,
  clearRestoreResult,
  getPendingRestore,
  getRestoreResult,
  requestRestore,
} from "./restore";

function createMigratedDb(dbFile: string, title: string): void {
  fs.mkdirSync(path.dirname(dbFile), { recursive: true });
  const sqlite = new Database(dbFile);
  try {
    const db = drizzle(sqlite, { schema });
    sqlite.pragma("foreign_keys = OFF");
    migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
    sqlite.pragma("foreign_keys = ON");

    const now = Date.now();
    db.insert(schema.projects)
      .values({
        id: `proj-${title}`,
        title,
        type: "AD",
        status: "DISCUSSION",
        currency: "RUB",
        entityType: "INDIVIDUAL",
        billingType: "FIXED",
        deadlineMode: "UNKNOWN",
        paymentMode: "UNKNOWN",
        createdAt: now,
        updatedAt: now,
      })
      .run();
  } finally {
    sqlite.close();
  }
}

function readProjectTitles(dbFile: string): string[] {
  const sqlite = new Database(dbFile, { readonly: true });
  try {
    const rows = sqlite.prepare("SELECT title FROM projects").all() as Array<{ title: string }>;
    return rows.map((row) => row.title);
  } finally {
    sqlite.close();
  }
}

describe("migrations and restore", () => {
  let tmpDir: string;
  let prevDataDir: string | undefined;
  let prevDbPath: string | undefined;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "colorcrm-restore-test-"));
    prevDataDir = process.env.CRM_DATA_DIR;
    prevDbPath = process.env.CRM_DB_PATH;
    process.env.CRM_DATA_DIR = tmpDir;
    delete process.env.CRM_DB_PATH;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (prevDataDir === undefined) delete process.env.CRM_DATA_DIR;
    else process.env.CRM_DATA_DIR = prevDataDir;

    if (prevDbPath === undefined) delete process.env.CRM_DB_PATH;
    else process.env.CRM_DB_PATH = prevDbPath;

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("runs all drizzle migrations on fresh SQLite db with zero foreign key violations", () => {
    const dbFile = path.join(tmpDir, "fresh.db");
    const sqlite = new Database(dbFile);
    try {
      const db = drizzle(sqlite, { schema });
      sqlite.pragma("foreign_keys = OFF");
      migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
      sqlite.pragma("foreign_keys = ON");

      const violations = sqlite.pragma("foreign_key_check") as unknown[];
      expect(violations).toEqual([]);

      const columns = sqlite.pragma("table_info('projects')") as Array<{ name: string }>;
      expect(columns.some((col) => col.name === "archive_reason")).toBe(true);
    } finally {
      sqlite.close();
    }
  });

  it("restores valid SQLite backup and preserves safety copy", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});

    const dbFile = path.join(tmpDir, "crm.db");
    const backupName = "crm-2026-11-11_12-00-00-000.db";
    const backupFile = path.join(tmpDir, "backups", backupName);

    createMigratedDb(dbFile, "CurrentWork");
    createMigratedDb(backupFile, "FromBackup");

    const req = requestRestore(backupName);
    expect(req).toEqual({ ok: true });
    expect(getPendingRestore()?.source).toBe(backupName);

    const restored = await applyPendingRestore();
    expect(restored).toBe(backupName);
    expect(getPendingRestore()).toBeNull();
    expect(getRestoreResult()?.ok).toBe(true);
    expect(getRestoreResult()?.source).toBe(backupName);
    clearRestoreResult();
    expect(getRestoreResult()).toBeNull();

    expect(readProjectTitles(dbFile)).toEqual(["FromBackup"]);

    const backupEntries = fs.readdirSync(path.join(tmpDir, "backups"));
    expect(backupEntries.some((name) => name.startsWith("crm-before-restore-"))).toBe(true);
  });

  it("rejects corrupted non-SQLite backup and leaves working db intact", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    const dbFile = path.join(tmpDir, "crm.db");
    const corruptName = "crm-2026-11-11_13-00-00-000.db";
    const corruptFile = path.join(tmpDir, "backups", corruptName);

    createMigratedDb(dbFile, "IntactWork");
    fs.mkdirSync(path.dirname(corruptFile), { recursive: true });
    fs.writeFileSync(corruptFile, "not a sqlite database file", "utf8");

    const req = requestRestore(corruptName);
    expect(req).toEqual({ ok: true });

    const restored = await applyPendingRestore();
    expect(restored).toBeNull();
    expect(getPendingRestore()).toBeNull();
    expect(getRestoreResult()?.ok).toBe(false);
    expect(getRestoreResult()?.errorCode).toBe("corrupt");
    expect(getRestoreResult()?.source).toBe(corruptName);

    expect(readProjectTitles(dbFile)).toEqual(["IntactWork"]);
  });
});
