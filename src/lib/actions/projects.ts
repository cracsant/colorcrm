"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import type { z } from "zod";
import { PROJECT_STATUSES } from "@/lib/constants";
import { assertActionAuth } from "@/lib/auth-server";
import { todayISO } from "@/lib/dates";
import { db } from "@/lib/db";
import { payments, projectExtras, projects, timeEntries } from "@/lib/db/schema";
import { debtMinor, earnedMinor, hoursTotal, paidInProjectCurrency } from "@/lib/derived";
import { toMinor } from "@/lib/money";
import {
  closeProjectSchema,
  fieldErrors,
  formToObject,
  MAX_TITLE_LENGTH,
  projectSchema,
  projectUnitsSchema,
  updateProjectNotesSchema,
} from "@/lib/validation";
import { handleActionError } from "./errors";
import type { ActionResult } from "./types";

function revalidateProject(projectId?: string) {
  revalidatePath("/projects");
  revalidatePath("/finance");
  revalidatePath("/time");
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

/** Сумма из строки в минорные единицы; пустое поле — null, <= 0 — ошибка. */
function parseOptionalAmount(
  value?: string,
): { ok: true; minor: number | null } | { ok: false; error: string } {
  if (!value) return { ok: true, minor: null };
  try {
    const minor = toMinor(value);
    if (minor <= 0) return { ok: false, error: "Сумма должна быть больше нуля" };
    return { ok: true, minor };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

export async function createProject(formData: FormData): Promise<ActionResult<string>> {
  try {
    const authError = await assertActionAuth();
    if (authError) return authError;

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
  } catch (err) {
    return handleActionError(err, "Не удалось создать проект");
  }
}

export async function updateProject(formData: FormData): Promise<ActionResult> {
  try {
    const authError = await assertActionAuth();
    if (authError) return authError;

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

    if (existing.currency !== data.currency) {
      const existingPayment = db
        .select({ id: payments.id })
        .from(payments)
        .where(eq(payments.projectId, id))
        .get();
      if (existingPayment) {
        const message = "Нельзя сменить валюту проекта, по которому уже есть платежи";
        return { ok: false, error: message, fieldErrors: { currency: message } };
      }

      const existingExtra = db
        .select({ id: projectExtras.id })
        .from(projectExtras)
        .where(eq(projectExtras.projectId, id))
        .get();
      if (existingExtra) {
        const message = "Нельзя сменить валюту проекта, по которому уже есть доплаты";
        return { ok: false, error: message, fieldErrors: { currency: message } };
      }
    }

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
  } catch (err) {
    return handleActionError(err, "Не удалось обновить проект");
  }
}

export async function updateProjectStatus(formData: FormData): Promise<ActionResult> {
  try {
    const authError = await assertActionAuth();
    if (authError) return authError;

    const id = String(formData.get("id") ?? "");
    const status = String(formData.get("status") ?? "");

    if (!id) return { ok: false, error: "Проект не найден" };
    if (!PROJECT_STATUSES.includes(status as (typeof PROJECT_STATUSES)[number])) {
      return { ok: false, error: "Неизвестный статус" };
    }

    const project = db.select().from(projects).where(eq(projects.id, id)).get();
    if (!project) return { ok: false, error: "Проект не найден" };
    if (project.archivedAt != null) {
      return { ok: false, error: "Верните проект в работу, чтобы менять статус" };
    }

    const now = Date.now();
    const statusChangedAt = project.status === status ? project.statusChangedAt : now;
    db.update(projects)
      .set({ status, statusChangedAt, updatedAt: now })
      .where(eq(projects.id, id))
      .run();

    revalidateProject(id);
    return { ok: true };
  } catch (err) {
    return handleActionError(err, "Не удалось сменить статус");
  }
}

export async function setProjectUnitsDone(formData: FormData): Promise<ActionResult> {
  try {
    const authError = await assertActionAuth();
    if (authError) return authError;

    const parsed = projectUnitsSchema.safeParse(formToObject(formData));
    if (!parsed.success) {
      return { ok: false, error: "Проверьте поля", fieldErrors: fieldErrors(parsed.error) };
    }

    const project = db.select().from(projects).where(eq(projects.id, parsed.data.projectId)).get();
    if (!project) return { ok: false, error: "Проект не найден" };

    if (project.unitsTotal == null || project.unitsTotal <= 0) {
      return { ok: false, error: "Сначала задайте общий объём проекта" };
    }

    const done = Math.max(0, Math.min(parsed.data.unitsDone, project.unitsTotal));

    db.update(projects)
      .set({ unitsDone: done, updatedAt: Date.now() })
      .where(eq(projects.id, project.id))
      .run();

    revalidateProject(project.id);
    return { ok: true };
  } catch (err) {
    return handleActionError(err, "Не удалось обновить объём");
  }
}

export async function closeProject(
  id: string,
  options?: { recordPayment?: boolean; method?: string; paidAt?: string },
): Promise<ActionResult<{ paymentRecorded: boolean; paidMinor: number }>> {
  try {
    const authError = await assertActionAuth();
    if (authError) return authError;

    const parsed = closeProjectSchema.safeParse({
      id,
      recordPayment: options?.recordPayment ?? false,
      method: options?.method,
      paidAt: options?.paidAt,
    });
    if (!parsed.success) {
      return { ok: false, error: "Проверьте поля", fieldErrors: fieldErrors(parsed.error) };
    }

    const result = db.transaction((tx) => {
      const existing = tx.select().from(projects).where(eq(projects.id, parsed.data.id)).get();
      if (!existing) {
        return { ok: false as const, error: "Проект не найден" };
      }
      if (existing.archivedAt != null) {
        return { ok: false as const, error: "Проект уже закрыт или в архиве" };
      }

      const now = Date.now();
      let paymentRecorded = false;
      let paidMinor = 0;

      if (parsed.data.recordPayment) {
        const extras = tx
          .select()
          .from(projectExtras)
          .where(eq(projectExtras.projectId, existing.id))
          .all();
        const projectPayments = tx
          .select()
          .from(payments)
          .where(eq(payments.projectId, existing.id))
          .all();
        const projectTime = tx
          .select()
          .from(timeEntries)
          .where(eq(timeEntries.projectId, existing.id))
          .all();

        const hours = hoursTotal(projectTime);
        const extrasMinor = extras.reduce((sum, item) => sum + item.amountMinor, 0);
        const earned = earnedMinor(existing, hours, extrasMinor);
        const paid = paidInProjectCurrency(projectPayments, existing.currency);
        const debt = debtMinor(earned, paid);

        if (debt > 0) {
          tx.insert(payments)
            .values({
              id: randomUUID(),
              projectId: existing.id,
              amountMinor: debt,
              currency: existing.currency,
              fxRateToProject: null,
              paidAt: parsed.data.paidAt ?? todayISO(),
              method: parsed.data.method,
              note: "Финальная оплата",
              createdAt: now,
            })
            .run();
          paymentRecorded = true;
          paidMinor = debt;
        }
      }

      tx.update(projects)
        .set({
          status: "DELIVERY",
          statusChangedAt: existing.status === "DELIVERY" ? existing.statusChangedAt : now,
          archivedAt: now,
          archiveReason: "COMPLETED",
          updatedAt: now,
        })
        .where(eq(projects.id, existing.id))
        .run();

      return { ok: true as const, data: { paymentRecorded, paidMinor } };
    });

    if (!result.ok) return result;

    revalidateProject(parsed.data.id);
    return result;
  } catch (err) {
    return handleActionError(err, "Не удалось закрыть проект");
  }
}

export async function archiveProject(formData: FormData): Promise<ActionResult> {
  try {
    const authError = await assertActionAuth();
    if (authError) return authError;

    const id = String(formData.get("id") ?? "");
    if (!id) return { ok: false, error: "Проект не найден" };

    const project = db.select().from(projects).where(eq(projects.id, id)).get();
    if (!project) return { ok: false, error: "Проект не найден" };
    if (project.archivedAt != null) {
      return { ok: false, error: "Верните проект в работу, чтобы менять статус" };
    }

    const now = Date.now();
    db.update(projects)
      .set({ archivedAt: now, archiveReason: "CANCELLED", updatedAt: now })
      .where(eq(projects.id, id))
      .run();

    revalidateProject(id);
    return { ok: true };
  } catch (err) {
    return handleActionError(err, "Не удалось отправить проект в архив");
  }
}

export async function unarchiveProject(formData: FormData): Promise<ActionResult> {
  try {
    const authError = await assertActionAuth();
    if (authError) return authError;

    const id = String(formData.get("id") ?? "");
    if (!id) return { ok: false, error: "Проект не найден" };

    const project = db.select().from(projects).where(eq(projects.id, id)).get();
    if (!project) return { ok: false, error: "Проект не найден" };
    if (project.archivedAt != null) {
      return { ok: false, error: "Верните проект в работу, чтобы менять статус" };
    }

    db.update(projects)
      .set({ archivedAt: null, archiveReason: null, updatedAt: Date.now() })
      .where(eq(projects.id, id))
      .run();

    revalidateProject(id);
    return { ok: true };
  } catch (err) {
    return handleActionError(err, "Не удалось вернуть проект в работу");
  }
}

export async function updateProjectNotes(id: string, notes: string): Promise<ActionResult> {
  try {
    const authError = await assertActionAuth();
    if (authError) return authError;

    const parsed = updateProjectNotesSchema.safeParse({ id, notes });
    if (!parsed.success) {
      return { ok: false, error: "Проверьте поля", fieldErrors: fieldErrors(parsed.error) };
    }

    const project = db.select().from(projects).where(eq(projects.id, parsed.data.id)).get();
    if (!project) return { ok: false, error: "Проект не найден" };

    db.update(projects)
      .set({ notes: parsed.data.notes ?? null, updatedAt: Date.now() })
      .where(eq(projects.id, parsed.data.id))
      .run();

    revalidateProject(parsed.data.id);
    return { ok: true };
  } catch (err) {
    return handleActionError(err, "Не удалось сохранить заметки");
  }
}

export async function duplicateProject(formData: FormData): Promise<ActionResult<string>> {
  try {
    const authError = await assertActionAuth();
    if (authError) return authError;

    const id = String(formData.get("id") ?? "");
    if (!id) return { ok: false, error: "Проект не найден" };

    const existing = db.select().from(projects).where(eq(projects.id, id)).get();
    if (!existing) return { ok: false, error: "Проект не найден" };

    const suffix = " (копия)";
    const baseTitle = existing.title.slice(0, MAX_TITLE_LENGTH - suffix.length).trimEnd();
    const copyTitle = `${baseTitle}${suffix}`;
    const newId = randomUUID();
    const now = Date.now();

    db.insert(projects)
      .values({
        id: newId,
        title: copyTitle,
        clientName: existing.clientName,
        type: existing.type,
        status: "DISCUSSION",
        statusChangedAt: now,
        currency: existing.currency,
        entityType: existing.entityType,
        billingType: existing.billingType,
        fixedAmountMinor: existing.fixedAmountMinor,
        hourlyRateMinor: existing.hourlyRateMinor,
        deadline: null,
        deadlineMode: "UNKNOWN",
        paymentDueDate: null,
        paymentMode: "UNKNOWN",
        durationMinutes: existing.durationMinutes,
        unitsLabel: existing.unitsLabel,
        unitsTotal: existing.unitsTotal,
        unitsDone: 0,
        notes: existing.notes,
        createdAt: now,
        updatedAt: now,
        archivedAt: null,
        archiveReason: null,
      })
      .run();

    revalidateProject();
    return { ok: true, data: newId };
  } catch (err) {
    return handleActionError(err, "Не удалось дублировать проект");
  }
}

export async function deleteProject(formData: FormData): Promise<ActionResult> {
  try {
    const authError = await assertActionAuth();
    if (authError) return authError;

    const id = String(formData.get("id") ?? "");
    if (!id) return { ok: false, error: "Проект не найден" };

    db.delete(projects).where(eq(projects.id, id)).run();
    revalidateProject();
    return { ok: true };
  } catch (err) {
    return handleActionError(err, "Не удалось удалить проект");
  }
}
