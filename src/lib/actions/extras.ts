"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { assertActionAuth } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { projectExtras, projects } from "@/lib/db/schema";
import { getDictionary, type Locale } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n/server";
import { toMinor } from "@/lib/money";
import { fieldErrors, formToObject, getValidationSchemas } from "@/lib/validation";
import { handleActionError } from "./errors";
import type { ActionResult } from "./types";

function revalidateExtra(projectId: string) {
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/projects");
  revalidatePath("/finance");
  revalidatePath("/");
}

function parseAmount(
  value: string,
  locale: Locale,
): { ok: true; minor: number } | { ok: false; error: string } {
  try {
    const minor = toMinor(value, locale);
    if (minor <= 0) {
      return { ok: false, error: getDictionary(locale).errors.amountMustBePositive };
    }
    return { ok: true, minor };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

export async function createExtra(formData: FormData): Promise<ActionResult> {
  const locale = await getServerLocale();
  const { errors } = getDictionary(locale);
  try {
    const authError = await assertActionAuth(locale);
    if (authError) return authError;

    const { extraSchema } = getValidationSchemas(locale);
    const parsed = extraSchema.safeParse(formToObject(formData));
    if (!parsed.success) {
      return { ok: false, error: errors.checkFields, fieldErrors: fieldErrors(parsed.error) };
    }

    const amount = parseAmount(parsed.data.amount, locale);
    if (!amount.ok) {
      return { ok: false, error: errors.invalidAmount, fieldErrors: { amount: amount.error } };
    }

    const now = Date.now();
    db.transaction((tx) => {
      tx.insert(projectExtras)
        .values({
          id: randomUUID(),
          projectId: parsed.data.projectId,
          title: parsed.data.title,
          amountMinor: amount.minor,
          date: parsed.data.date,
          note: parsed.data.note ?? null,
          createdAt: now,
        })
        .run();

      tx.update(projects)
        .set({ updatedAt: now })
        .where(eq(projects.id, parsed.data.projectId))
        .run();
    });

    revalidateExtra(parsed.data.projectId);
    return { ok: true };
  } catch (err) {
    return handleActionError(err, errors.extraCreateFailed, locale);
  }
}

export async function updateExtra(formData: FormData): Promise<ActionResult> {
  const locale = await getServerLocale();
  const { errors } = getDictionary(locale);
  try {
    const authError = await assertActionAuth(locale);
    if (authError) return authError;

    const id = String(formData.get("id") ?? "");
    if (!id) return { ok: false, error: errors.extraNotFound };

    const { extraSchema } = getValidationSchemas(locale);
    const parsed = extraSchema.safeParse(formToObject(formData));
    if (!parsed.success) {
      return { ok: false, error: errors.checkFields, fieldErrors: fieldErrors(parsed.error) };
    }

    const existing = db.select().from(projectExtras).where(eq(projectExtras.id, id)).get();
    if (!existing || existing.projectId !== parsed.data.projectId) {
      return { ok: false, error: errors.extraNotFound };
    }

    const amount = parseAmount(parsed.data.amount, locale);
    if (!amount.ok) {
      return { ok: false, error: errors.invalidAmount, fieldErrors: { amount: amount.error } };
    }

    const now = Date.now();
    db.transaction((tx) => {
      tx.update(projectExtras)
        .set({
          title: parsed.data.title,
          amountMinor: amount.minor,
          date: parsed.data.date,
          note: parsed.data.note ?? null,
        })
        .where(eq(projectExtras.id, id))
        .run();

      tx.update(projects).set({ updatedAt: now }).where(eq(projects.id, existing.projectId)).run();
    });

    revalidateExtra(existing.projectId);
    return { ok: true };
  } catch (err) {
    return handleActionError(err, errors.extraUpdateFailed, locale);
  }
}

export async function deleteExtra(formData: FormData): Promise<ActionResult> {
  const locale = await getServerLocale();
  const { errors } = getDictionary(locale);
  try {
    const authError = await assertActionAuth(locale);
    if (authError) return authError;

    const id = String(formData.get("id") ?? "");
    const projectId = String(formData.get("projectId") ?? "");
    if (!id || !projectId) return { ok: false, error: errors.extraNotFound };

    const existing = db.select().from(projectExtras).where(eq(projectExtras.id, id)).get();
    if (!existing || existing.projectId !== projectId) {
      return { ok: false, error: errors.extraNotFound };
    }

    db.transaction((tx) => {
      tx.delete(projectExtras).where(eq(projectExtras.id, id)).run();
      tx.update(projects).set({ updatedAt: Date.now() }).where(eq(projects.id, projectId)).run();
    });
    revalidateExtra(projectId);
    return { ok: true };
  } catch (err) {
    return handleActionError(err, errors.extraDeleteFailed, locale);
  }
}
