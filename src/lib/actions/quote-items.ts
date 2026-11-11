"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { quoteItems } from "@/lib/db/schema";
import { toMinor } from "@/lib/money";
import { fieldErrors, formToObject, quoteItemSchema } from "@/lib/validation";
import type { ActionResult } from "./types";

function revalidateProject(projectId: string) {
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/projects");
  revalidatePath("/");
}

export async function createQuoteItem(formData: FormData): Promise<ActionResult> {
  const parsed = quoteItemSchema.safeParse(formToObject(formData));
  if (!parsed.success) {
    return { ok: false, error: "Проверьте поля", fieldErrors: fieldErrors(parsed.error) };
  }

  let unitPriceMinor: number;
  try {
    unitPriceMinor = toMinor(parsed.data.unitPrice);
  } catch (error) {
    return {
      ok: false,
      error: "Некорректная цена",
      fieldErrors: { unitPrice: (error as Error).message },
    };
  }

  const amountMinor = Math.round(parsed.data.qty * unitPriceMinor);

  try {
    db.insert(quoteItems)
      .values({
        id: randomUUID(),
        projectId: parsed.data.projectId,
        title: parsed.data.title,
        kind: parsed.data.kind,
        qty: parsed.data.qty,
        unitPriceMinor,
        amountMinor,
        orderIndex: 0,
        note: parsed.data.note,
      })
      .run();
  } catch {
    return { ok: false, error: "Проект не найден" };
  }

  revalidateProject(parsed.data.projectId);
  return { ok: true };
}

export async function updateQuoteItem(formData: FormData): Promise<ActionResult> {
  const id = String(formData.get("id") ?? "");
  if (!id) return { ok: false, error: "Позиция не найдена" };

  const parsed = quoteItemSchema.safeParse(formToObject(formData));
  if (!parsed.success) {
    return { ok: false, error: "Проверьте поля", fieldErrors: fieldErrors(parsed.error) };
  }

  const item = db.select().from(quoteItems).where(eq(quoteItems.id, id)).get();
  if (!item || item.projectId !== parsed.data.projectId) {
    return { ok: false, error: "Позиция не найдена" };
  }

  let unitPriceMinor: number;
  try {
    unitPriceMinor = toMinor(parsed.data.unitPrice);
  } catch (error) {
    return {
      ok: false,
      error: "Некорректная цена",
      fieldErrors: { unitPrice: (error as Error).message },
    };
  }

  const amountMinor = Math.round(parsed.data.qty * unitPriceMinor);

  db.update(quoteItems)
    .set({
      title: parsed.data.title,
      kind: parsed.data.kind,
      qty: parsed.data.qty,
      unitPriceMinor,
      amountMinor,
      note: parsed.data.note,
    })
    .where(eq(quoteItems.id, id))
    .run();

  revalidateProject(item.projectId);
  return { ok: true };
}

export async function deleteQuoteItem(formData: FormData): Promise<ActionResult> {
  const id = String(formData.get("id") ?? "");
  const projectId = String(formData.get("projectId") ?? "");
  if (!id || !projectId) return { ok: false, error: "Позиция не найдена" };

  const item = db.select().from(quoteItems).where(eq(quoteItems.id, id)).get();
  if (!item || item.projectId !== projectId) {
    return { ok: false, error: "Позиция не найдена" };
  }

  db.delete(quoteItems).where(eq(quoteItems.id, id)).run();
  revalidateProject(projectId);
  return { ok: true };
}
