"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { timeEntries } from "@/lib/db/schema";
import { fieldErrors, formToObject, timeEntrySchema } from "@/lib/validation";
import type { ActionResult } from "./types";

function revalidateTime(projectId: string) {
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/time");
  revalidatePath("/");
}

export async function createTimeEntry(formData: FormData): Promise<ActionResult> {
  const parsed = timeEntrySchema.safeParse(formToObject(formData));
  if (!parsed.success) {
    return { ok: false, error: "Проверьте поля", fieldErrors: fieldErrors(parsed.error) };
  }

  try {
    db.insert(timeEntries)
      .values({
        id: randomUUID(),
        projectId: parsed.data.projectId,
        date: parsed.data.date,
        hours: parsed.data.hours,
        note: parsed.data.note,
        createdAt: Date.now(),
      })
      .run();
  } catch {
    return { ok: false, error: "Проект не найден" };
  }

  revalidateTime(parsed.data.projectId);
  return { ok: true };
}

export async function updateTimeEntry(formData: FormData): Promise<ActionResult> {
  const id = String(formData.get("id") ?? "");
  if (!id) return { ok: false, error: "Запись не найдена" };

  const parsed = timeEntrySchema.safeParse(formToObject(formData));
  if (!parsed.success) {
    return { ok: false, error: "Проверьте поля", fieldErrors: fieldErrors(parsed.error) };
  }

  const entry = db.select().from(timeEntries).where(eq(timeEntries.id, id)).get();
  if (!entry) return { ok: false, error: "Запись не найдена" };

  try {
    db.update(timeEntries)
      .set({
        projectId: parsed.data.projectId,
        date: parsed.data.date,
        hours: parsed.data.hours,
        note: parsed.data.note,
      })
      .where(eq(timeEntries.id, id))
      .run();
  } catch {
    return { ok: false, error: "Проект не найден" };
  }

  revalidateTime(entry.projectId);
  if (entry.projectId !== parsed.data.projectId) revalidateTime(parsed.data.projectId);
  return { ok: true };
}

export async function deleteTimeEntry(formData: FormData): Promise<ActionResult> {
  const id = String(formData.get("id") ?? "");
  const projectId = String(formData.get("projectId") ?? "");
  if (!id || !projectId) return { ok: false, error: "Запись не найдена" };

  const entry = db.select().from(timeEntries).where(eq(timeEntries.id, id)).get();
  if (!entry || entry.projectId !== projectId) {
    return { ok: false, error: "Запись не найдена" };
  }

  db.delete(timeEntries).where(eq(timeEntries.id, id)).run();
  revalidateTime(projectId);
  return { ok: true };
}
