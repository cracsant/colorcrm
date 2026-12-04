"use server";

import { revalidatePath } from "next/cache";
import { assertActionAuth } from "@/lib/auth-server";
import { backupDatabase } from "@/lib/backup";
import { commitStagedImport } from "@/lib/backup-transfer";
import { closeDatabaseSafely } from "@/lib/db";
import { getDictionary } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n/server";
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
  const locale = await getServerLocale();
  const { errors } = getDictionary(locale);
  try {
    const authError = await assertActionAuth(locale);
    if (authError) return authError;

    const destination = await backupDatabase();
    revalidatePath("/settings");
    return { ok: true, data: destination ?? "" };
  } catch (err) {
    return handleActionError(err, errors.backupCreateFailed, locale);
  }
}

export async function restoreFromBackup(
  formData: FormData,
): Promise<ActionResult<{ autoRestart: boolean }>> {
  const locale = await getServerLocale();
  const { errors } = getDictionary(locale);
  try {
    const authError = await assertActionAuth(locale);
    if (authError) return authError;

    const name = String(formData.get("name") ?? "");
    const result = requestRestore(name, locale);
    if (!result.ok) return result;

    revalidatePath("/settings");
    return { ok: true, data: { autoRestart: scheduleProductionRestart() } };
  } catch (err) {
    return handleActionError(err, errors.backupRestoreRequestFailed, locale);
  }
}

export async function confirmDatabaseImport(
  token: string,
): Promise<ActionResult<{ autoRestart: boolean }>> {
  const locale = await getServerLocale();
  const { errors } = getDictionary(locale);
  try {
    const authError = await assertActionAuth(locale);
    if (authError) return authError;

    const result = commitStagedImport(token, Date.now(), locale);
    if (!result.ok) return result;

    revalidatePath("/settings");
    return { ok: true, data: { autoRestart: scheduleProductionRestart() } };
  } catch (err) {
    return handleActionError(err, errors.backupImportCommitFailed, locale);
  }
}

export async function cancelPendingRestore(): Promise<ActionResult> {
  const locale = await getServerLocale();
  const { errors } = getDictionary(locale);
  try {
    const authError = await assertActionAuth(locale);
    if (authError) return authError;

    cancelRestore();
    revalidatePath("/settings");
    return { ok: true };
  } catch (err) {
    return handleActionError(err, errors.backupCancelRestoreFailed, locale);
  }
}

export async function dismissRestoreResult(): Promise<ActionResult> {
  const locale = await getServerLocale();
  const { errors } = getDictionary(locale);
  try {
    const authError = await assertActionAuth(locale);
    if (authError) return authError;

    clearRestoreResult();
    revalidatePath("/settings");
    return { ok: true };
  } catch (err) {
    return handleActionError(err, errors.backupDismissResultFailed, locale);
  }
}
