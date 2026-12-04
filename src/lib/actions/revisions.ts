"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { assertActionAuth } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { projects, revisions } from "@/lib/db/schema";
import { getDictionary } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n/server";
import { fieldErrors, formToObject, getValidationSchemas } from "@/lib/validation";
import { handleActionError } from "./errors";
import type { ActionResult } from "./types";

function revalidateRevision(projectId: string) {
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/");
}

export async function createRevision(formData: FormData): Promise<ActionResult> {
  const locale = await getServerLocale();
  const { errors } = getDictionary(locale);
  try {
    const authError = await assertActionAuth(locale);
    if (authError) return authError;

    const { revisionSchema } = getValidationSchemas(locale);
    const parsed = revisionSchema.safeParse(formToObject(formData));
    if (!parsed.success) {
      return { ok: false, error: errors.checkFields, fieldErrors: fieldErrors(parsed.error) };
    }

    const now = Date.now();
    db.transaction((tx) => {
      tx.insert(revisions)
        .values({
          id: randomUUID(),
          projectId: parsed.data.projectId,
          roundNumber: parsed.data.roundNumber,
          isPaid: parsed.data.isPaid === "1" ? 1 : 0,
          note: parsed.data.note ?? null,
          createdAt: now,
        })
        .run();

      tx.update(projects)
        .set({ updatedAt: now })
        .where(eq(projects.id, parsed.data.projectId))
        .run();
    });

    revalidateRevision(parsed.data.projectId);
    return { ok: true };
  } catch (err) {
    return handleActionError(err, errors.revisionCreateFailed, locale);
  }
}

export async function updateRevision(id: string, formData: FormData): Promise<ActionResult> {
  const locale = await getServerLocale();
  const { errors } = getDictionary(locale);
  try {
    const authError = await assertActionAuth(locale);
    if (authError) return authError;

    const { updateRevisionSchema } = getValidationSchemas(locale);
    const parsed = updateRevisionSchema.safeParse({ ...formToObject(formData), id });
    if (!parsed.success) {
      return { ok: false, error: errors.checkFields, fieldErrors: fieldErrors(parsed.error) };
    }

    const existing = db.select().from(revisions).where(eq(revisions.id, parsed.data.id)).get();
    if (!existing || existing.projectId !== parsed.data.projectId) {
      return { ok: false, error: errors.revisionNotFound };
    }

    db.transaction((tx) => {
      tx.update(revisions)
        .set({
          roundNumber: parsed.data.roundNumber,
          isPaid: parsed.data.isPaid === "1" ? 1 : 0,
          note: parsed.data.note ?? null,
        })
        .where(eq(revisions.id, parsed.data.id))
        .run();

      tx.update(projects)
        .set({ updatedAt: Date.now() })
        .where(eq(projects.id, existing.projectId))
        .run();
    });

    revalidateRevision(existing.projectId);
    return { ok: true };
  } catch (err) {
    return handleActionError(err, errors.revisionUpdateFailed, locale);
  }
}

export async function deleteRevision(formData: FormData): Promise<ActionResult> {
  const locale = await getServerLocale();
  const { errors } = getDictionary(locale);
  try {
    const authError = await assertActionAuth(locale);
    if (authError) return authError;

    const id = String(formData.get("id") ?? "");
    const projectId = String(formData.get("projectId") ?? "");
    if (!id || !projectId) return { ok: false, error: errors.revisionNotFound };

    const revision = db.select().from(revisions).where(eq(revisions.id, id)).get();
    if (!revision || revision.projectId !== projectId) {
      return { ok: false, error: errors.revisionNotFound };
    }

    db.transaction((tx) => {
      tx.delete(revisions).where(eq(revisions.id, id)).run();
      tx.update(projects).set({ updatedAt: Date.now() }).where(eq(projects.id, projectId)).run();
    });
    revalidateRevision(projectId);
    return { ok: true };
  } catch (err) {
    return handleActionError(err, errors.revisionDeleteFailed, locale);
  }
}
