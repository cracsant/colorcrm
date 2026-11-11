import { z } from "zod";
import {
  BILLING_TYPES,
  DATE_MODES,
  ENTITY_TYPES,
  PAYMENT_METHODS,
  PROJECT_STATUSES,
  PROJECT_TYPES,
} from "@/lib/constants";
import { CURRENCIES } from "@/lib/money";

const optionalString = z
  .string()
  .optional()
  .transform((value) => {
    const trimmed = value?.trim();
    return trimmed ? trimmed : undefined;
  });

const optionalDate = z
  .string()
  .optional()
  .refine((value) => !value || /^\d{4}-\d{2}-\d{2}$/.test(value), "Неверная дата")
  .transform((value) => (value ? value : undefined));

const optionalNonNegativeInt = z.preprocess(
  (value) => (value === "" || value == null ? undefined : value),
  z.coerce.number().int().nonnegative().optional(),
);

export const projectSchema = z.object({
  title: z.string().trim().min(1, "Укажите название"),
  clientName: optionalString,
  type: z.enum(PROJECT_TYPES),
  status: z.enum(PROJECT_STATUSES),
  currency: z.enum(CURRENCIES),
  entityType: z.enum(ENTITY_TYPES),
  billingType: z.enum(BILLING_TYPES),
  fixedAmount: optionalString,
  hourlyRate: optionalString,
  deadlineMode: z.enum(DATE_MODES),
  deadline: optionalDate,
  paymentMode: z.enum(DATE_MODES),
  paymentDueDate: optionalDate,
  durationMinutes: optionalNonNegativeInt,
  unitsLabel: optionalString,
  unitsTotal: optionalNonNegativeInt,
  notes: optionalString,
});

export const projectUnitsSchema = z.object({
  projectId: z.string().min(1, "Проект не найден"),
  unitsDone: z.coerce.number().int().nonnegative("Количество не может быть отрицательным"),
});

export const projectIdSchema = z.object({
  id: z.string().min(1, "Проект не найден"),
});

export const extraSchema = z.object({
  id: optionalString,
  projectId: z.string().min(1, "Проект не найден"),
  title: z.string().trim().min(1, "Укажите название"),
  amount: z.string().trim().min(1, "Укажите сумму"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Укажите дату"),
  note: optionalString,
});

export const paymentSchema = z.object({
  id: optionalString,
  projectId: z.string().min(1, "Выберите проект"),
  amount: z.string().trim().min(1, "Укажите сумму"),
  currency: z.enum(CURRENCIES),
  fxRate: optionalString,
  paidAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Укажите дату"),
  method: z.enum(PAYMENT_METHODS),
  note: optionalString,
});

export const timeEntrySchema = z.object({
  id: optionalString,
  projectId: z.string().min(1, "Выберите проект"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Укажите дату"),
  hours: z.coerce.number().positive("Количество должно быть больше нуля"),
  note: optionalString,
});

export const revisionSchema = z.object({
  projectId: z.string().min(1, "Проект не найден"),
  roundNumber: z.coerce.number().int().positive("Укажите номер круга"),
  isPaid: z.enum(["0", "1"]),
  note: optionalString,
});

export function formToObject(formData: FormData): Record<string, string> {
  const object: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") object[key] = value;
  }
  return object;
}

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!result[key]) result[key] = issue.message;
  }
  return result;
}
