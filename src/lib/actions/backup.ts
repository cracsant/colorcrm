"use server";

import { revalidatePath } from "next/cache";
import { assertActionAuth } from "@/lib/auth-server";
import { backupDatabase } from "@/lib/backup";
import { commitStagedImport } from "@/lib/backup-transfer";
import { closeDatabaseSafely } from "@/lib/db";
import { cancelRestore, clearRestoreResult, requestRestore } from "@/lib/restore";
import { handleActionError } from "./errors";
import type { ActionResult } from "./types";

function isTruthyFlag(value: string | undefined): boolean {
  if (!value) return false;
  const normalized = value.trim().toLowerCase();
  return normalized === "true" || normalized === "1" || normalized === "yes";
}

function scheduleProductionRestart(): boolean {
  const autoRestart = isTruthyFlag(process.env.CRM_AUTO_RESTART);
  if (autoRestart) {
    setTimeout(() => {
      console.log("[ColorCRM] Перезапуск сервера для применения резервной копии...");
      closeDatabaseSafely();
      process.exit(0);
    }, 500).unref();
  }
  return autoRestart;
}

export async function createBackup(): Promise<ActionResult<string>> {
  try {
    const authError = await assertActionAuth();
    if (authError) return authError;

    const destination = await backupDatabase();
    revalidatePath("/settings");
    return { ok: true, data: destination ?? "" };
  } catch (err) {
    return handleActionError(err, "Не удалось создать резервную копию");
  }
}

/**
 * Заказывает восстановление из копии. В production/Docker инициирует мягкий
 * выход процесса через 500 мс (после отправки ответа клиенту) — Docker с
 * `restart: unless-stopped` автоматически поднимет контейнер за 2–3 секунды,
 * и `applyPendingRestore()` применит копию на старте.
 */
export async function restoreFromBackup(
  formData: FormData,
): Promise<ActionResult<{ autoRestart: boolean }>> {
  try {
    const authError = await assertActionAuth();
    if (authError) return authError;

    const name = String(formData.get("name") ?? "");
    const result = requestRestore(name);
    if (!result.ok) return result;

    revalidatePath("/settings");
    return { ok: true, data: { autoRestart: scheduleProductionRestart() } };
  } catch (err) {
    return handleActionError(err, "Не удалось заказать восстановление");
  }
}

/**
 * Подтверждает импорт ранее проверенного файла `.db` (шаг 2 после предпросмотра).
 * Использует тот же механизм отложенной подмены и автоперезапуска контейнера.
 */
export async function confirmDatabaseImport(
  token: string,
): Promise<ActionResult<{ autoRestart: boolean }>> {
  try {
    const authError = await assertActionAuth();
    if (authError) return authError;

    const result = commitStagedImport(token);
    if (!result.ok) return result;

    revalidatePath("/settings");
    return { ok: true, data: { autoRestart: scheduleProductionRestart() } };
  } catch (err) {
    return handleActionError(err, "Не удалось применить импортированную базу");
  }
}

export async function cancelPendingRestore(): Promise<ActionResult> {
  try {
    const authError = await assertActionAuth();
    if (authError) return authError;

    cancelRestore();
    revalidatePath("/settings");
    return { ok: true };
  } catch (err) {
    return handleActionError(err, "Не удалось отменить восстановление");
  }
}

export async function dismissRestoreResult(): Promise<ActionResult> {
  try {
    const authError = await assertActionAuth();
    if (authError) return authError;

    clearRestoreResult();
    revalidatePath("/settings");
    return { ok: true };
  } catch (err) {
    return handleActionError(err, "Не удалось скрыть уведомление");
  }
}
