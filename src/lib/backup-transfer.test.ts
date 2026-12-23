import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  clearExportSnapshots,
  clearImportStaging,
  commitStagedImport,
  getKnownMigrationsCount,
  hasSqliteHeader,
  MAX_IMPORT_BYTES,
  stageUploadedDatabase,
} from "./backup-transfer";
import { applyPendingRestore, getPendingRestore } from "./restore";

function createTestSqliteBuffer(setup: (db: Database.Database) => void): Buffer {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "colorcrm-bt-src-"));
  const filePath = path.join(dir, "sample.db");
  const db = new Database(filePath);
  try {
    setup(db);
  } finally {
    db.close();
  }
  const buffer = fs.readFileSync(filePath);
  fs.rmSync(dir, { recursive: true, force: true });
  return buffer;
}

describe("backup-transfer", () => {
  let tmpDir: string;
  const prevDataDir = process.env.CRM_DATA_DIR;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "colorcrm-bt-data-"));
    process.env.CRM_DATA_DIR = tmpDir;
  });

  afterEach(() => {
    if (prevDataDir === undefined) delete process.env.CRM_DATA_DIR;
    else process.env.CRM_DATA_DIR = prevDataDir;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("detects SQLite magic header accurately", () => {
    const valid = createTestSqliteBuffer((db) => {
      db.exec("CREATE TABLE t (id INTEGER)");
    });
    expect(hasSqliteHeader(valid)).toBe(true);
    expect(hasSqliteHeader(Buffer.from("not sqlite at all"))).toBe(false);
    expect(hasSqliteHeader(Buffer.alloc(0))).toBe(false);
  });

  it("rejects non-.db extension, too small, non-SQLite, and non-ColorCRM databases", async () => {
    const known = getKnownMigrationsCount();
    expect(known).toBeGreaterThanOrEqual(6);

    const validNonCrm = createTestSqliteBuffer((db) => {
      db.exec("CREATE TABLE unrelated (id INTEGER PRIMARY KEY)");
    });

    const badExt = await stageUploadedDatabase(validNonCrm, "notes.txt");
    expect(badExt.ok).toBe(false);

    const tooSmall = await stageUploadedDatabase(Buffer.from("SQLite format 3\0"), "tiny.db");
    expect(tooSmall.ok).toBe(false);

    const notSqlite = await stageUploadedDatabase(Buffer.alloc(8192, 0x41), "fake.db");
    expect(notSqlite.ok).toBe(false);

    const notCrm = await stageUploadedDatabase(validNonCrm, "other.db");
    expect(notCrm.ok).toBe(false);
    if (!notCrm.ok) {
      expect(notCrm.error).toContain("не база ColorCRM");
    }

    // Staging must be clean after failures
    expect(fs.existsSync(path.join(tmpDir, "import-staging.db"))).toBe(false);
  });

  it("rejects database from a newer ColorCRM version", async () => {
    const known = getKnownMigrationsCount();
    const futureDb = createTestSqliteBuffer((db) => {
      db.exec(
        "CREATE TABLE projects (id TEXT PRIMARY KEY, title TEXT, status TEXT, currency TEXT)",
      );
      db.exec("CREATE TABLE __drizzle_migrations (id INTEGER PRIMARY KEY)");
      const insert = db.prepare("INSERT INTO __drizzle_migrations (id) VALUES (?)");
      for (let i = 1; i <= known + 2; i++) insert.run(i);
    });

    const res = await stageUploadedDatabase(futureDb, "future.db");
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toContain("более новой версией");
    }
  });

  it("rejects database with incompatible projects columns, missing migrations, or FK violations", async () => {
    const wrongCols = createTestSqliteBuffer((db) => {
      db.exec("CREATE TABLE projects (id INTEGER PRIMARY KEY, name TEXT)");
      db.exec("CREATE TABLE __drizzle_migrations (id INTEGER PRIMARY KEY)");
      db.exec("INSERT INTO __drizzle_migrations (id) VALUES (1)");
    });
    const wrongColsRes = await stageUploadedDatabase(wrongCols, "wrong-cols.db");
    expect(wrongColsRes.ok).toBe(false);
    if (!wrongColsRes.ok) {
      expect(wrongColsRes.error).toContain("несовместима");
    }

    const noMigrations = createTestSqliteBuffer((db) => {
      db.exec(
        "CREATE TABLE projects (id TEXT PRIMARY KEY, title TEXT, status TEXT, currency TEXT)",
      );
    });
    const noMigRes = await stageUploadedDatabase(noMigrations, "no-mig.db");
    expect(noMigRes.ok).toBe(false);
    if (!noMigRes.ok) {
      expect(noMigRes.error).toContain("миграций");
    }

    const brokenFk = createTestSqliteBuffer((db) => {
      db.exec(
        "CREATE TABLE projects (id TEXT PRIMARY KEY, title TEXT, status TEXT, currency TEXT)",
      );
      db.exec(
        "CREATE TABLE payments (id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id))",
      );
      db.exec("CREATE TABLE __drizzle_migrations (id INTEGER PRIMARY KEY)");
      db.exec("INSERT INTO __drizzle_migrations (id) VALUES (1)");
      db.exec("PRAGMA foreign_keys = OFF");
      db.exec("INSERT INTO payments (id, project_id) VALUES ('pay1', 'missing-project')");
    });
    const fkRes = await stageUploadedDatabase(brokenFk, "broken-fk.db");
    expect(fkRes.ok).toBe(false);
    if (!fkRes.ok) {
      expect(fkRes.error).toContain("целостность связей");
    }
  });

  it("stages an older-version database (without project_extras) with needsMigration=true", async () => {
    const oldDb = createTestSqliteBuffer((db) => {
      db.exec(
        "CREATE TABLE projects (id TEXT PRIMARY KEY, title TEXT, status TEXT, currency TEXT)",
      );
      db.exec("CREATE TABLE payments (id TEXT PRIMARY KEY)");
      db.exec("CREATE TABLE __drizzle_migrations (id INTEGER PRIMARY KEY)");
      db.exec("INSERT INTO __drizzle_migrations (id) VALUES (1), (2)");
      db.exec(
        "INSERT INTO projects (id, title, status, currency) VALUES ('p1', 'Old project', 'IN_PROGRESS', 'RUB')",
      );
      db.exec("INSERT INTO payments (id) VALUES ('pay1'), ('pay2')");
    });

    const res = await stageUploadedDatabase(oldDb, "crm-v2-backup.db");
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.preview.projectsCount).toBe(1);
      expect(res.preview.paymentsCount).toBe(2);
      expect(res.preview.timeEntriesCount).toBe(0);
      expect(res.preview.extrasCount).toBe(0);
      expect(res.preview.needsMigration).toBe(true);
    }
  });

  it("stages valid ColorCRM DB, rejects wrong token, commits and applies pending restore", async () => {
    // Prepare an existing live crm.db so safety backup is exercised too
    const existingPath = path.join(tmpDir, "crm.db");
    const existingDb = new Database(existingPath);
    existingDb.exec("CREATE TABLE projects (id TEXT PRIMARY KEY, title TEXT)");
    existingDb.exec("INSERT INTO projects (id, title) VALUES ('old', 'Старая база')");
    existingDb.close();

    const known = getKnownMigrationsCount();
    const incomingBuf = createTestSqliteBuffer((db) => {
      db.exec(
        "CREATE TABLE projects (id TEXT PRIMARY KEY, title TEXT, status TEXT, currency TEXT)",
      );
      db.exec("CREATE TABLE payments (id TEXT PRIMARY KEY)");
      db.exec("CREATE TABLE time_entries (id TEXT PRIMARY KEY)");
      db.exec("CREATE TABLE project_extras (id TEXT PRIMARY KEY)");
      db.exec("CREATE TABLE revisions (id TEXT PRIMARY KEY)");
      db.exec("CREATE TABLE __drizzle_migrations (id INTEGER PRIMARY KEY)");
      const ins = db.prepare("INSERT INTO __drizzle_migrations (id) VALUES (?)");
      for (let i = 1; i <= known; i++) ins.run(i);

      db.exec(
        "INSERT INTO projects (id, title, status, currency) VALUES ('p1', 'Импортированный проект', 'IN_PROGRESS', 'RUB'), ('p2', 'Второй', 'DISCUSSION', 'RUB')",
      );
      db.exec("INSERT INTO payments (id) VALUES ('pay1')");
      db.exec("INSERT INTO time_entries (id) VALUES ('t1'), ('t2'), ('t3')");
      db.exec("INSERT INTO project_extras (id) VALUES ('e1')");
      db.exec("INSERT INTO revisions (id) VALUES ('r1'), ('r2')");
    });

    const staged = await stageUploadedDatabase(incomingBuf, "crm-2026-12-03.db");
    expect(staged.ok).toBe(true);
    if (!staged.ok) return;

    expect(staged.preview.projectsCount).toBe(2);
    expect(staged.preview.paymentsCount).toBe(1);
    expect(staged.preview.timeEntriesCount).toBe(3);
    expect(staged.preview.extrasCount).toBe(1);
    expect(staged.preview.revisionsCount).toBe(2);
    expect(staged.preview.needsMigration).toBe(false);
    expect(MAX_IMPORT_BYTES).toBe(50 * 1024 * 1024);

    // Wrong token is rejected
    expect(commitStagedImport("wrong-token").ok).toBe(false);

    // Correct token queues pending restore and clears staging
    const committed = commitStagedImport(staged.preview.token);
    expect(committed.ok).toBe(true);
    expect(fs.existsSync(path.join(tmpDir, "import-staging.db"))).toBe(false);
    expect(getPendingRestore()?.source).toBe("импорт: crm-2026-12-03.db");

    // Apply pending restore (same startup path as instrumentation.ts)
    const applied = await applyPendingRestore();
    expect(applied).toBe("импорт: crm-2026-12-03.db");

    const restoredDb = new Database(existingPath, { readonly: true });
    const rows = restoredDb.prepare("SELECT title FROM projects ORDER BY id").all() as Array<{
      title: string;
    }>;
    restoredDb.close();
    expect(rows.map((r) => r.title)).toEqual(["Импортированный проект", "Второй"]);

    // Safety backup of previous live DB was created with restricted 0600 mode
    const backupsDir = path.join(tmpDir, "backups");
    const backups = fs.readdirSync(backupsDir);
    const safetyName = backups.find((name) => name.startsWith("crm-before-restore-"));
    expect(safetyName).toBeDefined();
    if (safetyName) {
      expect(fs.statSync(path.join(backupsDir, safetyName)).mode & 0o777).toBe(0o600);
    }

    // clearImportStaging() does not touch active export snapshots; clearExportSnapshots() cleans them on startup
    const staleSnapshot = path.join(tmpDir, ".export-snapshot-stale.db");
    fs.writeFileSync(staleSnapshot, "stale", { mode: 0o600 });
    clearImportStaging();
    expect(fs.existsSync(staleSnapshot)).toBe(true);
    clearExportSnapshots();
    expect(fs.existsSync(staleSnapshot)).toBe(false);
  });
});
