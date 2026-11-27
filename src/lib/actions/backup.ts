"use server";

import { revalidatePath } from "next/cache";
import { backupDatabase } from "@/lib/backup";
import { cancelRestore, requestRestore } from "@/lib/restore";
import { handleActionError } from "./errors";
import type { ActionResult } from "./types";

export async function createBackup(): Promise<ActionResult<string>> {
  try {
    const destination = await backupDatabase();
    revalidatePath("/settings");
    return { ok: true, data: destination ?? "" };
  } catch (err) {
    return handleActionError(err, "Не удалось создать резервную копию");
  }
}

/**
 * Заказывает восстановление из копии. Файл базы подменится при следующем
 * запуске приложения — под открытым соединением SQLite это невозможно.
 */
export async function restoreFromBackup(formData: FormData): Promise<ActionResult> {
  try {
    const name = String(formData.get("name") ?? "");
    const result = requestRestore(name);
    if (!result.ok) return result;

    revalidatePath("/settings");
    return { ok: true };
  } catch (err) {
    return handleActionError(err, "Не удалось заказать восстановление");
  }
}

export async function cancelPendingRestore(): Promise<ActionResult> {
  try {
    cancelRestore();
    revalidatePath("/settings");
    return { ok: true };
  } catch (err) {
    return handleActionError(err, "Не удалось отменить восстановление");
  }
}
