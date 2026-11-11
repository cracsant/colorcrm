import { z } from "zod";
import {
  CLIENT_KINDS,
  PAYMENT_METHODS,
  PROJECT_STATUSES,
  PROJECT_TYPES,
  QUOTE_ITEM_KINDS,
  TAX_REGIMES,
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

export const clientSchema = z.object({
  name: z.string().trim().min(1, "Укажите название"),
  kind: z.enum(CLIENT_KINDS),
  contactName: optionalString,
  email: optionalString,
  phone: optionalString,
  telegram: optionalString,
  legalName: optionalString,
  inn: optionalString,
  defaultCurrency: z.enum(CURRENCIES),
  note: optionalString,
});

export const projectSchema = z.object({
  clientId: z.string().min(1, "Выберите клиента"),
  title: z.string().trim().min(1, "Укажите название"),
  type: z.enum(PROJECT_TYPES),
  status: z.enum(PROJECT_STATUSES),
  currency: z.enum(CURRENCIES),
  deadline: optionalDate,
  paymentDueDate: optionalDate,
  durationMinutes: optionalNonNegativeInt,
  notes: optionalString,
});

export const quoteItemSchema = z.object({
  id: optionalString,
  projectId: z.string().min(1, "Проект не найден"),
  title: z.string().trim().min(1, "Укажите название"),
  kind: z.enum(QUOTE_ITEM_KINDS),
  qty: z.coerce.number().positive("Количество должно быть больше нуля"),
  unitPrice: z.string().trim().min(1, "Укажите цену"),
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
  days: z.coerce.number().positive("Количество должно быть больше нуля"),
  note: optionalString,
});

export const revisionSchema = z.object({
  projectId: z.string().min(1, "Проект не найден"),
  roundNumber: z.coerce.number().int().positive("Укажите номер круга"),
  isPaid: z.enum(["0", "1"]),
  amount: optionalString,
  note: optionalString,
});

export const settingsSchema = z.object({
  baseCurrency: z.enum(CURRENCIES),
  taxRegime: z.enum(TAX_REGIMES),
  taxRate: optionalString,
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
