"use server";

import { revalidatePath } from "next/cache";
import { backupDatabase } from "@/lib/backup";
import { cancelRestore, requestRestore } from "@/lib/restore";
import type { ActionResult } from "./types";

export async function createBackup(): Promise<ActionResult<string>> {
  const destination = await backupDatabase();
  revalidatePath("/settings");
  return { ok: true, data: destination ?? "" };
}

/**
 * Заказывает восстановление из копии. Файл базы подменится при следующем
 * запуске приложения — под открытым соединением SQLite это невозможно.
 */
export async function restoreFromBackup(formData: FormData): Promise<ActionResult> {
  const name = String(formData.get("name") ?? "");
  const result = requestRestore(name);
  if (!result.ok) return result;

  revalidatePath("/settings");
  return { ok: true };
}

export async function cancelPendingRestore(): Promise<ActionResult> {
  cancelRestore();
  revalidatePath("/settings");
  return { ok: true };
}
