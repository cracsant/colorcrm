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
import { getDictionary, type Locale } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n/server";
import { toMinor } from "@/lib/money";
import {
  fieldErrors,
  formToObject,
  getValidationSchemas,
  MAX_TITLE_LENGTH,
  type projectSchema as defaultProjectSchema,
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

function projectFields(data: z.infer<typeof defaultProjectSchema>) {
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
  value: string | undefined,
  locale: Locale,
): { ok: true; minor: number | null } | { ok: false; error: string } {
  if (!value) return { ok: true, minor: null };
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

export async function createProject(formData: FormData): Promise<ActionResult<string>> {
  const locale = await getServerLocale();
  const { errors } = getDictionary(locale);
  try {
    const authError = await assertActionAuth(locale);
    if (authError) return authError;

    const { projectSchema } = getValidationSchemas(locale);
    const parsed = projectSchema.safeParse(formToObject(formData));
    if (!parsed.success) {
      return { ok: false, error: errors.checkFields, fieldErrors: fieldErrors(parsed.error) };
    }

    const fixed = parseOptionalAmount(parsed.data.fixedAmount, locale);
    if (!fixed.ok) {
      return { ok: false, error: errors.invalidAmount, fieldErrors: { fixedAmount: fixed.error } };
    }
    const hourly = parseOptionalAmount(parsed.data.hourlyRate, locale);
    if (!hourly.ok) {
      return { ok: false, error: errors.invalidRate, fieldErrors: { hourlyRate: hourly.error } };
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
    return handleActionError(err, errors.projectCreateFailed, locale);
  }
}

export async function updateProject(formData: FormData): Promise<ActionResult> {
  const locale = await getServerLocale();
  const { errors } = getDictionary(locale);
  try {
    const authError = await assertActionAuth(locale);
    if (authError) return authError;

    const id = String(formData.get("id") ?? "");
    if (!id) return { ok: false, error: errors.projectNotFound };

    const { projectSchema } = getValidationSchemas(locale);
    const parsed = projectSchema.safeParse(formToObject(formData));
    if (!parsed.success) {
      return { ok: false, error: errors.checkFields, fieldErrors: fieldErrors(parsed.error) };
    }

    const existing = db.select().from(projects).where(eq(projects.id, id)).get();
    if (!existing) return { ok: false, error: errors.projectNotFound };

    const fixed = parseOptionalAmount(parsed.data.fixedAmount, locale);
    if (!fixed.ok) {
      return { ok: false, error: errors.invalidAmount, fieldErrors: { fixedAmount: fixed.error } };
    }
    const hourly = parseOptionalAmount(parsed.data.hourlyRate, locale);
    if (!hourly.ok) {
      return { ok: false, error: errors.invalidRate, fieldErrors: { hourlyRate: hourly.error } };
    }

    const data = projectFields(parsed.data);

    if (existing.archivedAt != null && data.status !== existing.status) {
      return {
        ok: false,
        error: errors.unarchiveToChangeStatus,
        fieldErrors: { status: errors.unarchiveToChangeStatus },
      };
    }

    if (existing.currency !== data.currency) {
      const existingPayment = db
        .select({ id: payments.id })
        .from(payments)
        .where(eq(payments.projectId, id))
        .get();
      if (existingPayment) {
        return {
          ok: false,
          error: errors.currencyChangePayments,
          fieldErrors: { currency: errors.currencyChangePayments },
        };
      }

      const existingExtra = db
        .select({ id: projectExtras.id })
        .from(projectExtras)
        .where(eq(projectExtras.projectId, id))
        .get();
      if (existingExtra) {
        return {
          ok: false,
          error: errors.currencyChangeExtras,
          fieldErrors: { currency: errors.currencyChangeExtras },
        };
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
    return handleActionError(err, errors.projectUpdateFailed, locale);
  }
}

export async function updateProjectStatus(formData: FormData): Promise<ActionResult> {
  const locale = await getServerLocale();
  const { errors } = getDictionary(locale);
  try {
    const authError = await assertActionAuth(locale);
    if (authError) return authError;

    const id = String(formData.get("id") ?? "");
    const status = String(formData.get("status") ?? "");

    if (!id) return { ok: false, error: errors.projectNotFound };
    if (!PROJECT_STATUSES.includes(status as (typeof PROJECT_STATUSES)[number])) {
      return { ok: false, error: errors.unknownStatus };
    }

    const project = db.select().from(projects).where(eq(projects.id, id)).get();
    if (!project) return { ok: false, error: errors.projectNotFound };
    if (project.archivedAt != null) {
      return { ok: false, error: errors.unarchiveToChangeStatus };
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
    return handleActionError(err, errors.statusUpdateFailed, locale);
  }
}

export async function setProjectUnitsDone(formData: FormData): Promise<ActionResult> {
  const locale = await getServerLocale();
  const { errors } = getDictionary(locale);
  try {
    const authError = await assertActionAuth(locale);
    if (authError) return authError;

    const { projectUnitsSchema } = getValidationSchemas(locale);
    const parsed = projectUnitsSchema.safeParse(formToObject(formData));
    if (!parsed.success) {
      return { ok: false, error: errors.checkFields, fieldErrors: fieldErrors(parsed.error) };
    }

    const project = db.select().from(projects).where(eq(projects.id, parsed.data.projectId)).get();
    if (!project) return { ok: false, error: errors.projectNotFound };

    if (project.unitsTotal == null || project.unitsTotal <= 0) {
      return { ok: false, error: errors.setUnitsTotalFirst };
    }

    const done = Math.max(0, Math.min(parsed.data.unitsDone, project.unitsTotal));

    db.update(projects)
      .set({ unitsDone: done, updatedAt: Date.now() })
      .where(eq(projects.id, project.id))
      .run();

    revalidateProject(project.id);
    return { ok: true };
  } catch (err) {
    return handleActionError(err, errors.unitsUpdateFailed, locale);
  }
}

export async function closeProject(
  id: string,
  options?: { recordPayment?: boolean; method?: string; paidAt?: string },
): Promise<ActionResult<{ paymentRecorded: boolean; paidMinor: number }>> {
  const locale = await getServerLocale();
  const { errors } = getDictionary(locale);
  try {
    const authError = await assertActionAuth(locale);
    if (authError) return authError;

    const { closeProjectSchema } = getValidationSchemas(locale);
    const parsed = closeProjectSchema.safeParse({
      id,
      recordPayment: options?.recordPayment ?? false,
      method: options?.method,
      paidAt: options?.paidAt,
    });
    if (!parsed.success) {
      return { ok: false, error: errors.checkFields, fieldErrors: fieldErrors(parsed.error) };
    }

    const result = db.transaction((tx) => {
      const existing = tx.select().from(projects).where(eq(projects.id, parsed.data.id)).get();
      if (!existing) {
        return { ok: false as const, error: errors.projectNotFound };
      }
      if (existing.archivedAt != null) {
        return { ok: false as const, error: errors.alreadyClosedOrArchived };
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
              note: errors.finalPaymentNote,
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
    return handleActionError(err, errors.projectCloseFailed, locale);
  }
}

export async function archiveProject(formData: FormData): Promise<ActionResult> {
  const locale = await getServerLocale();
  const { errors } = getDictionary(locale);
  try {
    const authError = await assertActionAuth(locale);
    if (authError) return authError;

    const id = String(formData.get("id") ?? "");
    if (!id) return { ok: false, error: errors.projectNotFound };

    const project = db.select().from(projects).where(eq(projects.id, id)).get();
    if (!project) return { ok: false, error: errors.projectNotFound };
    if (project.archivedAt != null) {
      return { ok: false, error: errors.alreadyClosedOrArchived };
    }

    const now = Date.now();
    db.update(projects)
      .set({ archivedAt: now, archiveReason: "CANCELLED", updatedAt: now })
      .where(eq(projects.id, id))
      .run();

    revalidateProject(id);
    return { ok: true };
  } catch (err) {
    return handleActionError(err, errors.projectArchiveFailed, locale);
  }
}

export async function unarchiveProject(formData: FormData): Promise<ActionResult> {
  const locale = await getServerLocale();
  const { errors } = getDictionary(locale);
  try {
    const authError = await assertActionAuth(locale);
    if (authError) return authError;

    const id = String(formData.get("id") ?? "");
    if (!id) return { ok: false, error: errors.projectNotFound };

    const project = db.select().from(projects).where(eq(projects.id, id)).get();
    if (!project) return { ok: false, error: errors.projectNotFound };

    db.update(projects)
      .set({ archivedAt: null, archiveReason: null, updatedAt: Date.now() })
      .where(eq(projects.id, id))
      .run();

    revalidateProject(id);
    return { ok: true };
  } catch (err) {
    return handleActionError(err, errors.projectUnarchiveFailed, locale);
  }
}

export async function updateProjectNotes(id: string, notes: string): Promise<ActionResult> {
  const locale = await getServerLocale();
  const { errors } = getDictionary(locale);
  try {
    const authError = await assertActionAuth(locale);
    if (authError) return authError;

    const { updateProjectNotesSchema } = getValidationSchemas(locale);
    const parsed = updateProjectNotesSchema.safeParse({ id, notes });
    if (!parsed.success) {
      return { ok: false, error: errors.checkFields, fieldErrors: fieldErrors(parsed.error) };
    }

    const project = db.select().from(projects).where(eq(projects.id, parsed.data.id)).get();
    if (!project) return { ok: false, error: errors.projectNotFound };

    db.update(projects)
      .set({ notes: parsed.data.notes ?? null, updatedAt: Date.now() })
      .where(eq(projects.id, parsed.data.id))
      .run();

    revalidateProject(parsed.data.id);
    return { ok: true };
  } catch (err) {
    return handleActionError(err, errors.notesSaveFailed, locale);
  }
}

export async function duplicateProject(formData: FormData): Promise<ActionResult<string>> {
  const locale = await getServerLocale();
  const { errors } = getDictionary(locale);
  try {
    const authError = await assertActionAuth(locale);
    if (authError) return authError;

    const id = String(formData.get("id") ?? "");
    if (!id) return { ok: false, error: errors.projectNotFound };

    const existing = db.select().from(projects).where(eq(projects.id, id)).get();
    if (!existing) return { ok: false, error: errors.projectNotFound };

    const suffix = errors.copySuffix;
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
    return handleActionError(err, errors.projectDuplicateFailed, locale);
  }
}

export async function deleteProject(formData: FormData): Promise<ActionResult> {
  const locale = await getServerLocale();
  const { errors } = getDictionary(locale);
  try {
    const authError = await assertActionAuth(locale);
    if (authError) return authError;

    const id = String(formData.get("id") ?? "");
    if (!id) return { ok: false, error: errors.projectNotFound };

    db.delete(projects).where(eq(projects.id, id)).run();
    revalidateProject();
    return { ok: true };
  } catch (err) {
    return handleActionError(err, errors.projectDeleteFailed, locale);
  }
}
