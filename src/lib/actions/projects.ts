"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { projects, stages } from "@/lib/db/schema";
import { DEFAULT_STAGE_TEMPLATES, PROJECT_STATUSES, STAGE_STATUSES } from "@/lib/constants";
import { fieldErrors, formToObject, projectSchema, projectUnitsSchema } from "@/lib/validation";
import type { ActionResult } from "./types";

function revalidateProject(projectId?: string) {
  revalidatePath("/projects");
  revalidatePath("/finance");
  revalidatePath("/");
  if (projectId) revalidatePath(`/projects/${projectId}`);
}

/**
 * Дата хранится только для режима «Дата». Плавающий и неизвестный срок
 * очищают поле явным null: Drizzle пропускает undefined при update,
 * и старая дата осталась бы в базе.
 */
function normalizeDates<
  T extends {
    deadlineMode: string;
    deadline?: string;
    paymentMode: string;
    paymentDueDate?: string;
  },
>(data: T) {
  return {
    ...data,
    deadline: data.deadlineMode === "DATE" ? (data.deadline ?? null) : null,
    paymentDueDate: data.paymentMode === "DATE" ? (data.paymentDueDate ?? null) : null,
  };
}

export async function createProject(formData: FormData): Promise<ActionResult<string>> {
  const parsed = projectSchema.safeParse(formToObject(formData));
  if (!parsed.success) {
    return { ok: false, error: "Проверьте поля", fieldErrors: fieldErrors(parsed.error) };
  }

  const projectId = randomUUID();
  const now = Date.now();
  const template = DEFAULT_STAGE_TEMPLATES[parsed.data.type] ?? DEFAULT_STAGE_TEMPLATES.OTHER;
  const data = normalizeDates(parsed.data);

  db.transaction((tx) => {
    tx.insert(projects)
      .values({ id: projectId, ...data, unitsDone: 0, createdAt: now, updatedAt: now })
      .run();

    template.forEach((kind, index) => {
      tx.insert(stages)
        .values({
          id: randomUUID(),
          projectId,
          kind,
          status: index === 0 ? "ACTIVE" : "PENDING",
          orderIndex: index,
        })
        .run();
    });
  });

  revalidateProject();
  return { ok: true, data: projectId };
}

export async function updateProject(formData: FormData): Promise<ActionResult> {
  const id = String(formData.get("id") ?? "");
  if (!id) return { ok: false, error: "Проект не найден" };

  const parsed = projectSchema.safeParse(formToObject(formData));
  if (!parsed.success) {
    return { ok: false, error: "Проверьте поля", fieldErrors: fieldErrors(parsed.error) };
  }

  const existing = db.select().from(projects).where(eq(projects.id, id)).get();
  if (!existing) return { ok: false, error: "Проект не найден" };

  const data = normalizeDates(parsed.data);
  const total = data.unitsTotal ?? null;
  const done = total == null ? 0 : Math.min(existing.unitsDone, total);

  db.update(projects)
    .set({ ...data, unitsDone: done, updatedAt: Date.now() })
    .where(eq(projects.id, id))
    .run();

  revalidateProject(id);
  return { ok: true };
}

export async function updateProjectStatus(formData: FormData): Promise<ActionResult> {
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");

  if (!id) return { ok: false, error: "Проект не найден" };
  if (!PROJECT_STATUSES.includes(status as (typeof PROJECT_STATUSES)[number])) {
    return { ok: false, error: "Неизвестный статус" };
  }

  const project = db.select().from(projects).where(eq(projects.id, id)).get();
  if (!project) return { ok: false, error: "Проект не найден" };

  db.update(projects).set({ status, updatedAt: Date.now() }).where(eq(projects.id, id)).run();

  revalidateProject(id);
  return { ok: true };
}

export async function setProjectUnitsDone(formData: FormData): Promise<ActionResult> {
  const parsed = projectUnitsSchema.safeParse(formToObject(formData));
  if (!parsed.success) {
    return { ok: false, error: "Проверьте поля", fieldErrors: fieldErrors(parsed.error) };
  }

  const project = db.select().from(projects).where(eq(projects.id, parsed.data.projectId)).get();
  if (!project) return { ok: false, error: "Проект не найден" };

  const total = project.unitsTotal ?? 0;
  const done = Math.max(
    0,
    total > 0 ? Math.min(parsed.data.unitsDone, total) : parsed.data.unitsDone,
  );

  db.update(projects)
    .set({ unitsDone: done, updatedAt: Date.now() })
    .where(eq(projects.id, project.id))
    .run();

  revalidateProject(project.id);
  return { ok: true };
}

export async function deleteProject(formData: FormData): Promise<ActionResult> {
  const id = String(formData.get("id") ?? "");
  if (!id) return { ok: false, error: "Проект не найден" };

  db.delete(projects).where(eq(projects.id, id)).run();
  revalidateProject();
  return { ok: true };
}

export async function updateStageStatus(formData: FormData): Promise<ActionResult> {
  const id = String(formData.get("id") ?? "");
  const projectId = String(formData.get("projectId") ?? "");
  const status = String(formData.get("status") ?? "");

  if (!id || !projectId) return { ok: false, error: "Этап не найден" };
  if (!STAGE_STATUSES.includes(status as (typeof STAGE_STATUSES)[number])) {
    return { ok: false, error: "Неизвестный статус этапа" };
  }

  const stage = db.select().from(stages).where(eq(stages.id, id)).get();
  if (!stage || stage.projectId !== projectId) {
    return { ok: false, error: "Этап не найден" };
  }

  db.update(stages)
    .set({ status, completedAt: status === "DONE" ? Date.now() : null })
    .where(eq(stages.id, id))
    .run();

  revalidateProject(projectId);
  return { ok: true };
}
