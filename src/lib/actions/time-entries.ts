"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { and, eq, ne } from "drizzle-orm";
import { assertActionAuth } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { projects, timeEntries } from "@/lib/db/schema";
import { getDictionary } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n/server";
import { MAX_PROJECT_HOURS } from "@/lib/money";
import { fieldErrors, formToObject, getValidationSchemas } from "@/lib/validation";
import { handleActionError } from "./errors";
import type { ActionResult } from "./types";

function revalidateTime(projectId: string) {
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/projects");
  revalidatePath("/finance");
  revalidatePath("/time");
  revalidatePath("/");
}

export async function createTimeEntry(formData: FormData): Promise<ActionResult> {
  const locale = await getServerLocale();
  const { errors } = getDictionary(locale);
  try {
    const authError = await assertActionAuth(locale);
    if (authError) return authError;

    const { timeEntrySchema } = getValidationSchemas(locale);
    const parsed = timeEntrySchema.safeParse(formToObject(formData));
    if (!parsed.success) {
      return { ok: false, error: errors.checkFields, fieldErrors: fieldErrors(parsed.error) };
    }

    const existing = db
      .select({ hours: timeEntries.hours })
      .from(timeEntries)
      .where(eq(timeEntries.projectId, parsed.data.projectId))
      .all();
    const existingHours = existing.reduce((sum, entry) => sum + entry.hours, 0);
    if (existingHours + parsed.data.hours > MAX_PROJECT_HOURS) {
      const msg = errors.maxProjectHours(MAX_PROJECT_HOURS);
      return { ok: false, error: msg, fieldErrors: { hours: msg } };
    }

    const now = Date.now();
    db.transaction((tx) => {
      tx.insert(timeEntries)
        .values({
          id: randomUUID(),
          projectId: parsed.data.projectId,
          date: parsed.data.date,
          hours: parsed.data.hours,
          note: parsed.data.note ?? null,
          createdAt: now,
        })
        .run();

      tx.update(projects)
        .set({ updatedAt: now })
        .where(eq(projects.id, parsed.data.projectId))
        .run();
    });

    revalidateTime(parsed.data.projectId);
    return { ok: true };
  } catch (err) {
    return handleActionError(err, errors.timeCreateFailed, locale);
  }
}

export async function updateTimeEntry(formData: FormData): Promise<ActionResult> {
  const locale = await getServerLocale();
  const { errors } = getDictionary(locale);
  try {
    const authError = await assertActionAuth(locale);
    if (authError) return authError;

    const id = String(formData.get("id") ?? "");
    if (!id) return { ok: false, error: errors.timeEntryNotFound };

    const { timeEntrySchema } = getValidationSchemas(locale);
    const parsed = timeEntrySchema.safeParse(formToObject(formData));
    if (!parsed.success) {
      return { ok: false, error: errors.checkFields, fieldErrors: fieldErrors(parsed.error) };
    }

    const entry = db.select().from(timeEntries).where(eq(timeEntries.id, id)).get();
    if (!entry) return { ok: false, error: errors.timeEntryNotFound };

    const existing = db
      .select({ hours: timeEntries.hours })
      .from(timeEntries)
      .where(and(eq(timeEntries.projectId, parsed.data.projectId), ne(timeEntries.id, id)))
      .all();
    const existingHours = existing.reduce((sum, item) => sum + item.hours, 0);
    if (existingHours + parsed.data.hours > MAX_PROJECT_HOURS) {
      const msg = errors.maxProjectHours(MAX_PROJECT_HOURS);
      return { ok: false, error: msg, fieldErrors: { hours: msg } };
    }

    const now = Date.now();
    db.transaction((tx) => {
      tx.update(timeEntries)
        .set({
          projectId: parsed.data.projectId,
          date: parsed.data.date,
          hours: parsed.data.hours,
          note: parsed.data.note ?? null,
        })
        .where(eq(timeEntries.id, id))
        .run();

      tx.update(projects).set({ updatedAt: now }).where(eq(projects.id, entry.projectId)).run();
      if (entry.projectId !== parsed.data.projectId) {
        tx.update(projects)
          .set({ updatedAt: now })
          .where(eq(projects.id, parsed.data.projectId))
          .run();
      }
    });

    revalidateTime(entry.projectId);
    if (entry.projectId !== parsed.data.projectId) revalidateTime(parsed.data.projectId);
    return { ok: true };
  } catch (err) {
    return handleActionError(err, errors.timeUpdateFailed, locale);
  }
}

export async function deleteTimeEntry(formData: FormData): Promise<ActionResult> {
  const locale = await getServerLocale();
  const { errors } = getDictionary(locale);
  try {
    const authError = await assertActionAuth(locale);
    if (authError) return authError;

    const id = String(formData.get("id") ?? "");
    const projectId = String(formData.get("projectId") ?? "");
    if (!id || !projectId) return { ok: false, error: errors.timeEntryNotFound };

    const entry = db.select().from(timeEntries).where(eq(timeEntries.id, id)).get();
    if (!entry || entry.projectId !== projectId) {
      return { ok: false, error: errors.timeEntryNotFound };
    }

    db.transaction((tx) => {
      tx.delete(timeEntries).where(eq(timeEntries.id, id)).run();
      tx.update(projects).set({ updatedAt: Date.now() }).where(eq(projects.id, projectId)).run();
    });
    revalidateTime(projectId);
    return { ok: true };
  } catch (err) {
    return handleActionError(err, errors.timeDeleteFailed, locale);
  }
}
