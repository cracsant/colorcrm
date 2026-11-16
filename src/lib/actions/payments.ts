"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { payments, projects } from "@/lib/db/schema";
import { MAX_FX_RATE, toMinor } from "@/lib/money";
import { fieldErrors, formToObject, paymentSchema } from "@/lib/validation";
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

  const rate = Number(data.fxRate.replace(",", "."));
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

export async function createPayment(formData: FormData): Promise<ActionResult> {
  const parsed = paymentSchema.safeParse(formToObject(formData));
  if (!parsed.success) {
    return { ok: false, error: "Проверьте поля", fieldErrors: fieldErrors(parsed.error) };
  }

  const project = db.select().from(projects).where(eq(projects.id, parsed.data.projectId)).get();
  if (!project) return { ok: false, error: "Проект не найден" };

  const resolved = resolvePayment(parsed.data, project.currency);
  if (!resolved.ok) return resolved;

  db.insert(payments)
    .values({
      id: randomUUID(),
      projectId: parsed.data.projectId,
      amountMinor: resolved.amountMinor,
      currency: parsed.data.currency,
      fxRateToProject: resolved.fxRateToProject,
      paidAt: parsed.data.paidAt,
      method: parsed.data.method,
      note: parsed.data.note,
      createdAt: Date.now(),
    })
    .run();

  revalidatePayment(parsed.data.projectId);
  return { ok: true };
}

export async function updatePayment(formData: FormData): Promise<ActionResult> {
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

  db.update(payments)
    .set({
      projectId: parsed.data.projectId,
      amountMinor: resolved.amountMinor,
      currency: parsed.data.currency,
      fxRateToProject: resolved.fxRateToProject,
      paidAt: parsed.data.paidAt,
      method: parsed.data.method,
      note: parsed.data.note,
    })
    .where(eq(payments.id, id))
    .run();

  revalidatePayment(payment.projectId);
  if (payment.projectId !== parsed.data.projectId) revalidatePayment(parsed.data.projectId);
  return { ok: true };
}

export async function deletePayment(formData: FormData): Promise<ActionResult> {
  const id = String(formData.get("id") ?? "");
  const projectId = String(formData.get("projectId") ?? "");
  if (!id || !projectId) return { ok: false, error: "Платёж не найден" };

  const payment = db.select().from(payments).where(eq(payments.id, id)).get();
  if (!payment || payment.projectId !== projectId) {
    return { ok: false, error: "Платёж не найден" };
  }

  db.delete(payments).where(eq(payments.id, id)).run();
  revalidatePayment(projectId);
  return { ok: true };
}
