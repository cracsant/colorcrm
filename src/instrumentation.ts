export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  try {
    const fs = await import("node:fs");
    const { getDbPath } = await import("@/lib/paths");
    const { backupDatabase } = await import("@/lib/backup");
    const { applyPendingRestore, getPendingRestore } = await import("@/lib/restore");
    const { runMigrations } = await import("@/lib/db/migrate");

    // Порядок важен. `backupDatabase()` и `runMigrations()` открывают соединение
    // с базой, а подменить файл под открытым соединением нельзя. Поэтому при
    // заказанном восстановлении обычный стартовый бэкап пропускается:
    // `applyPendingRestore()` сам снимает страховочную копию и меняет файл,
    // и только потом открывается база и применяются миграции.
    if (getPendingRestore()) {
      await applyPendingRestore();
    } else if (fs.existsSync(getDbPath())) {
      await backupDatabase();
    }

    runMigrations();
  } catch (error) {
    console.error("[ColorCRM] Ошибка инициализации:", error);
    throw error;
  }
}
