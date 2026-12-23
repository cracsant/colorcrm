const globalForLifecycle = globalThis as unknown as {
  __crmShutdownHooksRegistered?: boolean;
  __crmReady?: boolean;
};

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  globalForLifecycle.__crmReady = false;

  try {
    const fs = await import("node:fs");
    const { getAuthConfig, getOrCreateAuthSecret } = await import("@/lib/auth");
    const { logMisconfiguredAuthOnce } = await import("@/lib/auth-server");
    const { getDbPath } = await import("@/lib/paths");
    const { clearExportSnapshots, clearImportStaging } = await import("@/lib/backup-transfer");
    const { applyPendingRestore, getPendingRestore } = await import("@/lib/restore");

    // Удаляем незавершённые файлы импорта и зависшие снимки скачивания от предыдущей сессии.
    clearImportStaging();
    clearExportSnapshots();

    const auth = getAuthConfig();
    if (auth.mode === "misconfigured") {
      logMisconfiguredAuthOnce();
    } else if (auth.mode === "enabled") {
      getOrCreateAuthSecret();
    }

    // КРИТИЧНО: нельзя импортировать `@/lib/db` или `@/lib/db/migrate` до
    // `applyPendingRestore()`! Модуль `@/lib/db` открывает соединение SQLite
    // сразу при импорте — на Linux `renameSync` заменил бы путь на диске, но
    // открытый дескриптор продолжил бы читать старый unlinked inode.
    if (getPendingRestore()) {
      await applyPendingRestore();
    } else if (fs.existsSync(getDbPath())) {
      const { backupDatabase } = await import("@/lib/backup");
      await backupDatabase();
    }

    const { runMigrations } = await import("@/lib/db/migrate");
    const { startDailyBackupScheduler } = await import("@/lib/backup-scheduler");
    const { checkpointDatabaseSafely, closeDatabaseSafely } = await import("@/lib/db");

    runMigrations();
    startDailyBackupScheduler();
    globalForLifecycle.__crmReady = true;

    if (!globalForLifecycle.__crmShutdownHooksRegistered) {
      globalForLifecycle.__crmShutdownHooksRegistered = true;

      const onSignal = (signal: NodeJS.Signals) => {
        console.log(`[ColorCRM] Получен ${signal}, сбрасываю WAL в основной файл базы...`);
        checkpointDatabaseSafely();
      };

      process.once("SIGTERM", () => onSignal("SIGTERM"));
      process.once("SIGINT", () => onSignal("SIGINT"));
      process.once("exit", () => {
        closeDatabaseSafely();
      });
    }
  } catch (error) {
    console.error("[ColorCRM] Ошибка инициализации:", error);
    throw error;
  }
}
