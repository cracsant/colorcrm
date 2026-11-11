export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  try {
    const fs = await import("node:fs");
    const { getDbPath } = await import("@/lib/paths");
    const { backupDatabase } = await import("@/lib/backup");
    const { runMigrations } = await import("@/lib/db/migrate");

    if (fs.existsSync(getDbPath())) {
      await backupDatabase();
    }

    runMigrations();
  } catch (error) {
    console.error("[ColorCRM] Ошибка инициализации:", error);
  }
}
