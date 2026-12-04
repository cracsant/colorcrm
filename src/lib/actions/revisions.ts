"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { assertActionAuth } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { projects, revisions } from "@/lib/db/schema";
import { fieldErrors, formToObject, revisionSchema, updateRevisionSchema } from "@/lib/validation";
import { handleActionError } from "./errors";
import type { ActionResult } from "./types";

function revalidateRevision(projectId: string) {
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/");
}

export async function createRevision(formData: FormData): Promise<ActionResult> {
  try {
    const authError = await assertActionAuth();
    if (authError) return authError;

    const parsed = revisionSchema.safeParse(formToObject(formData));
    if (!parsed.success) {
      return { ok: false, error: "Проверьте поля", fieldErrors: fieldErrors(parsed.error) };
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
    return handleActionError(err, "Не удалось добавить круг правок");
  }
}

export async function updateRevision(id: string, formData: FormData): Promise<ActionResult> {
  try {
    const authError = await assertActionAuth();
    if (authError) return authError;

    const parsed = updateRevisionSchema.safeParse({ ...formToObject(formData), id });
    if (!parsed.success) {
      return { ok: false, error: "Проверьте поля", fieldErrors: fieldErrors(parsed.error) };
    }

    const existing = db.select().from(revisions).where(eq(revisions.id, parsed.data.id)).get();
    if (!existing || existing.projectId !== parsed.data.projectId) {
      return { ok: false, error: "Круг не найден" };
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
    return handleActionError(err, "Не удалось обновить круг правок");
  }
}

export async function deleteRevision(formData: FormData): Promise<ActionResult> {
  try {
    const authError = await assertActionAuth();
    if (authError) return authError;

    const id = String(formData.get("id") ?? "");
    const projectId = String(formData.get("projectId") ?? "");
    if (!id || !projectId) return { ok: false, error: "Круг не найден" };

    const revision = db.select().from(revisions).where(eq(revisions.id, id)).get();
    if (!revision || revision.projectId !== projectId) {
      return { ok: false, error: "Круг не найден" };
    }

    db.transaction((tx) => {
      tx.delete(revisions).where(eq(revisions.id, id)).run();
      tx.update(projects).set({ updatedAt: Date.now() }).where(eq(projects.id, projectId)).run();
    });
    revalidateRevision(projectId);
    return { ok: true };
  } catch (err) {
    return handleActionError(err, "Не удалось удалить круг правок");
  }
}
