"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { revisions } from "@/lib/db/schema";
import { toMinor } from "@/lib/money";
import { fieldErrors, formToObject, revisionSchema } from "@/lib/validation";
import type { ActionResult } from "./types";

function revalidateRevision(projectId: string) {
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/");
}

export async function createRevision(formData: FormData): Promise<ActionResult> {
  const parsed = revisionSchema.safeParse(formToObject(formData));
  if (!parsed.success) {
    return { ok: false, error: "Проверьте поля", fieldErrors: fieldErrors(parsed.error) };
  }

  let amountMinor: number | null = null;
  if (parsed.data.isPaid === "1" && parsed.data.amount) {
    try {
      amountMinor = toMinor(parsed.data.amount);
    } catch (error) {
      return {
        ok: false,
        error: "Некорректная сумма",
        fieldErrors: { amount: (error as Error).message },
      };
    }
  }

  try {
    db.insert(revisions)
      .values({
        id: randomUUID(),
        projectId: parsed.data.projectId,
        roundNumber: parsed.data.roundNumber,
        isPaid: parsed.data.isPaid === "1" ? 1 : 0,
        amountMinor,
        note: parsed.data.note,
        createdAt: Date.now(),
      })
      .run();
  } catch {
    return { ok: false, error: "Проект не найден" };
  }

  revalidateRevision(parsed.data.projectId);
  return { ok: true };
}

export async function deleteRevision(formData: FormData): Promise<ActionResult> {
  const id = String(formData.get("id") ?? "");
  const projectId = String(formData.get("projectId") ?? "");
  if (!id || !projectId) return { ok: false, error: "Круг не найден" };

  const revision = db.select().from(revisions).where(eq(revisions.id, id)).get();
  if (!revision || revision.projectId !== projectId) {
    return { ok: false, error: "Круг не найден" };
  }

  db.delete(revisions).where(eq(revisions.id, id)).run();
  revalidateRevision(projectId);
  return { ok: true };
}
