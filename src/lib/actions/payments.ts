"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { assertActionAuth } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { payments, projectExtras, projects, timeEntries } from "@/lib/db/schema";
import { debtMinor, earnedMinor, hoursTotal, paidInProjectCurrency } from "@/lib/derived";
import { MAX_FX_RATE, toMinor } from "@/lib/money";
import { fieldErrors, formToObject, paymentSchema } from "@/lib/validation";
import { handleActionError } from "./errors";
import type { ActionResult } from "./types";

function revalidatePayment(projectId: string) {
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/finance");
  revalidatePath("/projects");
  revalidatePath("/");
}

type ResolvedPayment =
  | { ok: true; amountMinor: number; fxRateToProject: number | null }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

const FX_RATE_RE = /^\d+([.,]\d+)?$/;

function resolvePayment(
  data: { amount: string; currency: string; fxRate?: string },
  projectCurrency: string,
): ResolvedPayment {
  let amountMinor: number;
  try {
    amountMinor = toMinor(data.amount);
  } catch (error) {
    return {
      ok: false,
      error: "Некорректная сумма",
      fieldErrors: { amount: (error as Error).message },
    };
  }

  if (amountMinor <= 0) {
    return {
      ok: false,
      error: "Сумма должна быть больше нуля",
      fieldErrors: { amount: "Сумма должна быть больше нуля" },
    };
  }

  if (data.currency === projectCurrency) {
    return { ok: true, amountMinor, fxRateToProject: null };
  }

  if (!data.fxRate) {
    return {
      ok: false,
      error: "Укажите курс",
      fieldErrors: { fxRate: "Курс обязателен при другой валюте" },
    };
  }

  const trimmed = data.fxRate.trim();
  if (!FX_RATE_RE.test(trimmed)) {
    return {
      ok: false,
      error: "Некорректный курс",
      fieldErrors: { fxRate: "Некорректный курс" },
    };
  }

  const rate = Number(trimmed.replace(",", "."));
  if (!Number.isFinite(rate) || rate <= 0) {
    return {
      ok: false,
      error: "Некорректный курс",
      fieldErrors: { fxRate: "Некорректный курс" },
    };
  }
  // Курс ограничен сверху: произведение с суммой должно оставаться точным.
  if (rate > MAX_FX_RATE) {
    return {
      ok: false,
      error: "Слишком большой курс",
      fieldErrors: { fxRate: `Курс не больше ${MAX_FX_RATE}` },
    };
  }

  return { ok: true, amountMinor, fxRateToProject: rate };
}

export async function createPayment(
  formData: FormData,
): Promise<ActionResult<{ suggestClose?: boolean; projectId?: string }>> {
  try {
    const authError = await assertActionAuth();
    if (authError) return authError;

    const parsed = paymentSchema.safeParse(formToObject(formData));
    if (!parsed.success) {
      return { ok: false, error: "Проверьте поля", fieldErrors: fieldErrors(parsed.error) };
    }

    const project = db.select().from(projects).where(eq(projects.id, parsed.data.projectId)).get();
    if (!project) return { ok: false, error: "Проект не найден" };

    const resolved = resolvePayment(parsed.data, project.currency);
    if (!resolved.ok) return resolved;

    const now = Date.now();
    db.transaction((tx) => {
      tx.insert(payments)
        .values({
          id: randomUUID(),
          projectId: parsed.data.projectId,
          amountMinor: resolved.amountMinor,
          currency: parsed.data.currency,
          fxRateToProject: resolved.fxRateToProject,
          paidAt: parsed.data.paidAt,
          method: parsed.data.method,
          note: parsed.data.note ?? null,
          createdAt: now,
        })
        .run();

      tx.update(projects)
        .set({ updatedAt: now })
        .where(eq(projects.id, parsed.data.projectId))
        .run();
    });

    let suggestClose = false;
    if (project.archivedAt == null && project.status === "DELIVERY") {
      const extras = db
        .select()
        .from(projectExtras)
        .where(eq(projectExtras.projectId, project.id))
        .all();
      const projectPayments = db
        .select()
        .from(payments)
        .where(eq(payments.projectId, project.id))
        .all();
      const projectTime = db
        .select()
        .from(timeEntries)
        .where(eq(timeEntries.projectId, project.id))
        .all();

      const hours = hoursTotal(projectTime);
      const extrasMinor = extras.reduce((sum, item) => sum + item.amountMinor, 0);
      const earned = earnedMinor(project, hours, extrasMinor);
      const paid = paidInProjectCurrency(projectPayments, project.currency);
      if (debtMinor(earned, paid) <= 0) {
        suggestClose = true;
      }
    }

    revalidatePayment(parsed.data.projectId);
    return {
      ok: true,
      data: suggestClose ? { suggestClose: true, projectId: project.id } : {},
    };
  } catch (err) {
    return handleActionError(err, "Не удалось добавить платёж");
  }
}

export async function updatePayment(formData: FormData): Promise<ActionResult> {
  try {
    const authError = await assertActionAuth();
    if (authError) return authError;

    const id = String(formData.get("id") ?? "");
    if (!id) return { ok: false, error: "Платёж не найден" };

    const parsed = paymentSchema.safeParse(formToObject(formData));
    if (!parsed.success) {
      return { ok: false, error: "Проверьте поля", fieldErrors: fieldErrors(parsed.error) };
    }

    const payment = db.select().from(payments).where(eq(payments.id, id)).get();
    if (!payment) return { ok: false, error: "Платёж не найден" };

    const project = db.select().from(projects).where(eq(projects.id, parsed.data.projectId)).get();
    if (!project) return { ok: false, error: "Проект не найден" };

    const resolved = resolvePayment(parsed.data, project.currency);
    if (!resolved.ok) return resolved;

    const now = Date.now();
    db.transaction((tx) => {
      tx.update(payments)
        .set({
          projectId: parsed.data.projectId,
          amountMinor: resolved.amountMinor,
          currency: parsed.data.currency,
          fxRateToProject: resolved.fxRateToProject,
          paidAt: parsed.data.paidAt,
          method: parsed.data.method,
          note: parsed.data.note ?? null,
        })
        .where(eq(payments.id, id))
        .run();

      tx.update(projects).set({ updatedAt: now }).where(eq(projects.id, payment.projectId)).run();
      if (payment.projectId !== parsed.data.projectId) {
        tx.update(projects)
          .set({ updatedAt: now })
          .where(eq(projects.id, parsed.data.projectId))
          .run();
      }
    });

    revalidatePayment(payment.projectId);
    if (payment.projectId !== parsed.data.projectId) revalidatePayment(parsed.data.projectId);
    return { ok: true };
  } catch (err) {
    return handleActionError(err, "Не удалось обновить платёж");
  }
}

export async function deletePayment(formData: FormData): Promise<ActionResult> {
  try {
    const authError = await assertActionAuth();
    if (authError) return authError;

    const id = String(formData.get("id") ?? "");
    const projectId = String(formData.get("projectId") ?? "");
    if (!id || !projectId) return { ok: false, error: "Платёж не найден" };

    const payment = db.select().from(payments).where(eq(payments.id, id)).get();
    if (!payment || payment.projectId !== projectId) {
      return { ok: false, error: "Платёж не найден" };
    }

    db.transaction((tx) => {
      tx.delete(payments).where(eq(payments.id, id)).run();
      tx.update(projects).set({ updatedAt: Date.now() }).where(eq(projects.id, projectId)).run();
    });
    revalidatePayment(projectId);
    return { ok: true };
  } catch (err) {
    return handleActionError(err, "Не удалось удалить платёж");
  }
}
