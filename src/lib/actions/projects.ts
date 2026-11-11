"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { projects } from "@/lib/db/schema";
import { PROJECT_STATUSES } from "@/lib/constants";
import { toMinor } from "@/lib/money";
import { fieldErrors, formToObject, projectSchema, projectUnitsSchema } from "@/lib/validation";
import type { z } from "zod";
import type { ActionResult } from "./types";

function revalidateProject(projectId?: string) {
  revalidatePath("/projects");
  revalidatePath("/finance");
  revalidatePath("/");
  if (projectId) revalidatePath(`/projects/${projectId}`);
}

/**
 * Явный список полей проекта. Суммы обрабатываются отдельно, а пустые
 * значения пишутся как null: Drizzle пропускает undefined при update,
 * и старое значение осталось бы в базе.
 */
function projectFields(data: z.infer<typeof projectSchema>) {
  return {
    title: data.title,
    clientName: data.clientName ?? null,
    type: data.type,
    status: data.status,
    currency: data.currency,
    entityType: data.entityType,
    billingType: data.billingType,
    deadlineMode: data.deadlineMode,
    deadline: data.deadlineMode === "DATE" ? (data.deadline ?? null) : null,
    paymentMode: data.paymentMode,
    paymentDueDate: data.paymentMode === "DATE" ? (data.paymentDueDate ?? null) : null,
    durationMinutes: data.durationMinutes ?? null,
    unitsLabel: data.unitsLabel ?? null,
    unitsTotal: data.unitsTotal ?? null,
    notes: data.notes ?? null,
  };
}

/** Сумма из строки в минорные единицы; пустое поле — null. */
function parseOptionalAmount(
  value?: string,
): { ok: true; minor: number | null } | { ok: false; error: string } {
  if (!value) return { ok: true, minor: null };
  try {
    return { ok: true, minor: toMinor(value) };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

export async function createProject(formData: FormData): Promise<ActionResult<string>> {
  const parsed = projectSchema.safeParse(formToObject(formData));
  if (!parsed.success) {
    return { ok: false, error: "Проверьте поля", fieldErrors: fieldErrors(parsed.error) };
  }

  const fixed = parseOptionalAmount(parsed.data.fixedAmount);
  if (!fixed.ok) {
    return { ok: false, error: "Некорректная сумма", fieldErrors: { fixedAmount: fixed.error } };
  }
  const hourly = parseOptionalAmount(parsed.data.hourlyRate);
  if (!hourly.ok) {
    return { ok: false, error: "Некорректная ставка", fieldErrors: { hourlyRate: hourly.error } };
  }

  const projectId = randomUUID();
  const now = Date.now();
  db.insert(projects)
    .values({
      id: projectId,
      ...projectFields(parsed.data),
      fixedAmountMinor: fixed.minor,
      hourlyRateMinor: hourly.minor,
      unitsDone: 0,
      statusChangedAt: now,
      createdAt: now,
      updatedAt: now,
    })
    .run();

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

  const fixed = parseOptionalAmount(parsed.data.fixedAmount);
  if (!fixed.ok) {
    return { ok: false, error: "Некорректная сумма", fieldErrors: { fixedAmount: fixed.error } };
  }
  const hourly = parseOptionalAmount(parsed.data.hourlyRate);
  if (!hourly.ok) {
    return { ok: false, error: "Некорректная ставка", fieldErrors: { hourlyRate: hourly.error } };
  }

  const data = projectFields(parsed.data);
  const total = data.unitsTotal ?? null;
  const done = total == null ? 0 : Math.min(existing.unitsDone, total);
  const statusChangedAt = existing.status === data.status ? existing.statusChangedAt : Date.now();

  db.update(projects)
    .set({
      ...data,
      fixedAmountMinor: fixed.minor,
      hourlyRateMinor: hourly.minor,
      unitsDone: done,
      statusChangedAt,
      updatedAt: Date.now(),
    })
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

  const now = Date.now();
  db.update(projects)
    .set({ status, statusChangedAt: now, updatedAt: now })
    .where(eq(projects.id, id))
    .run();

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

export async function archiveProject(formData: FormData): Promise<ActionResult> {
  const id = String(formData.get("id") ?? "");
  if (!id) return { ok: false, error: "Проект не найден" };

  const project = db.select().from(projects).where(eq(projects.id, id)).get();
  if (!project) return { ok: false, error: "Проект не найден" };

  const now = Date.now();
  db.update(projects).set({ archivedAt: now, updatedAt: now }).where(eq(projects.id, id)).run();

  revalidateProject(id);
  return { ok: true };
}

export async function unarchiveProject(formData: FormData): Promise<ActionResult> {
  const id = String(formData.get("id") ?? "");
  if (!id) return { ok: false, error: "Проект не найден" };

  const project = db.select().from(projects).where(eq(projects.id, id)).get();
  if (!project) return { ok: false, error: "Проект не найден" };

  db.update(projects)
    .set({ archivedAt: null, updatedAt: Date.now() })
    .where(eq(projects.id, id))
    .run();

  revalidateProject(id);
  return { ok: true };
}

export async function deleteProject(formData: FormData): Promise<ActionResult> {
  const id = String(formData.get("id") ?? "");
  if (!id) return { ok: false, error: "Проект не найден" };

  db.delete(projects).where(eq(projects.id, id)).run();
  revalidateProject();
  return { ok: true };
}
