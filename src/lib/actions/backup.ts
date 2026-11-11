"use server";

import { revalidatePath } from "next/cache";
import { backupDatabase } from "@/lib/backup";
import type { ActionResult } from "./types";

export async function createBackup(): Promise<ActionResult<string>> {
  const destination = await backupDatabase();
  revalidatePath("/settings");
  return { ok: true, data: destination ?? "" };
}
