import { backupDatabase } from "./backup";

const DEFAULT_BACKUP_HOUR = 4;
const DEFAULT_BACKUP_MINUTE = 0;

/**
 * Вычисляет миллисекунды до следующего запуска в локальном времени процесса
 * (учитывает переменную окружения `TZ`, например `Europe/Moscow`).
 * `minDelayMs` защищает от повторного мгновенного запуска, если таймер
 * проснулся на пару миллисекунд раньше целевой отметки.
 */
export function msUntilNextDailyRun(
  hour: number = DEFAULT_BACKUP_HOUR,
  minute: number = DEFAULT_BACKUP_MINUTE,
  now: Date = new Date(),
  minDelayMs: number = 0,
): number {
  const next = new Date(now.getTime());
  next.setHours(hour, minute, 0, 0);
  if (next.getTime() - now.getTime() <= minDelayMs) {
    next.setDate(next.getDate() + 1);
  }
  return next.getTime() - now.getTime();
}

const globalForScheduler = globalThis as unknown as {
  __crmBackupSchedulerStarted?: boolean;
};

/**
 * Запускает ежедневное автокопирование базы (в 04:00 локального времени).
 * Таймер помечен `.unref()`, поэтому не мешает корректной остановке процесса.
 */
export function startDailyBackupScheduler(
  hour: number = DEFAULT_BACKUP_HOUR,
  minute: number = DEFAULT_BACKUP_MINUTE,
): void {
  if (globalForScheduler.__crmBackupSchedulerStarted) return;
  globalForScheduler.__crmBackupSchedulerStarted = true;

  const scheduleNext = (minDelayMs = 0) => {
    const delayMs = msUntilNextDailyRun(hour, minute, new Date(), minDelayMs);
    const timer = setTimeout(async () => {
      try {
        const destination = await backupDatabase();
        if (destination) {
          console.log(`[ColorCRM] Ежедневная резервная копия создана: ${destination}`);
        }
      } catch (error) {
        console.error("[ColorCRM] Ошибка ежедневного резервного копирования:", error);
      } finally {
        scheduleNext(5_000);
      }
    }, delayMs);

    timer.unref();
  };

  scheduleNext();
}
