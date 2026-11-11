"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { settings } from "@/lib/db/schema";
import { settingsSchema, fieldErrors, formToObject } from "@/lib/validation";
import type { ActionResult } from "./types";

export async function saveSettings(formData: FormData): Promise<ActionResult> {
  const parsed = settingsSchema.safeParse(formToObject(formData));
  if (!parsed.success) {
    return { ok: false, error: "Проверьте поля", fieldErrors: fieldErrors(parsed.error) };
  }

  const entries: [string, string][] = [
    ["baseCurrency", parsed.data.baseCurrency],
    ["taxRegime", parsed.data.taxRegime],
    ["taxRate", parsed.data.taxRate ?? ""],
  ];

  for (const [key, value] of entries) {
    db.insert(settings)
      .values({ key, value })
      .onConflictDoUpdate({ target: settings.key, set: { value } })
      .run();
  }

  revalidatePath("/settings");
  return { ok: true };
}
