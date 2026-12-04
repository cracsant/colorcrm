import { format, isValid, parseISO } from "date-fns";
import { z } from "zod";
import {
  BILLING_TYPES,
  DATE_MODES,
  ENTITY_TYPES,
  PAYMENT_METHODS,
  PROJECT_STATUSES,
  PROJECT_TYPES,
} from "@/lib/constants";
import { CURRENCIES, MAX_HOURS_PER_ENTRY } from "@/lib/money";

/**
 * Пределы длины строк. Без них в поле можно вставить мегабайт текста: это
 * раздувает базу и ломает вёрстку. Значения выбраны с большим запасом —
 * в реальной работе такие строки не встречаются.
 */
export const MAX_TITLE_LENGTH = 200;
export const MAX_NAME_LENGTH = 120;
export const MAX_NOTE_LENGTH = 2000;
export const MAX_UNITS_LABEL_LENGTH = 50;
export const MAX_DURATION_MINUTES = 100_000;
export const MAX_UNITS_TOTAL = 100_000;
export const MAX_REVISION_ROUND = 1_000;

const optionalString = z
  .string()
  .optional()
  .transform((value) => {
    const trimmed = value?.trim();
    return trimmed ? trimmed : undefined;
  });

/** Необязательная строка с пределом длины. */
const optionalText = (max: number, message: string) =>
  optionalString.refine((value) => value == null || value.length <= max, message);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Проверяет, что строка — реальная календарная дата в формате YYYY-MM-DD. */
export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const parsed = parseISO(value);
  return isValid(parsed) && format(parsed, "yyyy-MM-dd") === value;
}

const optionalDate = z
  .string()
  .optional()
  .refine((value) => !value || isValidIsoDate(value), "Неверная дата")
  .transform((value) => (value ? value : undefined));

const requiredDate = z.string().min(1, "Укажите дату").refine(isValidIsoDate, "Неверная дата");

const optionalNonNegativeInt = z.preprocess(
  (value) => (value === "" || value == null ? undefined : value),
  z.coerce
    .number()
    .int()
    .nonnegative()
    .max(MAX_DURATION_MINUTES, `Не больше ${MAX_DURATION_MINUTES}`)
    .optional(),
);

const optionalPositiveInt = z.preprocess(
  (value) => (value === "" || value == null ? undefined : value),
  z.coerce
    .number()
    .int("Укажите целое число")
    .min(1, "Минимум 1")
    .max(MAX_UNITS_TOTAL, `Не больше ${MAX_UNITS_TOTAL}`)
    .optional(),
);

export const projectSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Укажите название")
      .max(MAX_TITLE_LENGTH, `Название не длиннее ${MAX_TITLE_LENGTH} символов`),
    clientName: optionalText(MAX_NAME_LENGTH, `Заказчик не длиннее ${MAX_NAME_LENGTH} символов`),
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
    unitsLabel: optionalText(
      MAX_UNITS_LABEL_LENGTH,
      `Подпись не длиннее ${MAX_UNITS_LABEL_LENGTH} символов`,
    ),
    unitsTotal: optionalPositiveInt,
    notes: optionalText(MAX_NOTE_LENGTH, `Заметки не длиннее ${MAX_NOTE_LENGTH} символов`),
  })
  .superRefine((data, ctx) => {
    if (data.deadlineMode === "DATE" && !data.deadline) {
      ctx.addIssue({
        code: "custom",
        path: ["deadline"],
        message: "Укажите дату дедлайна",
      });
    }
    if (data.paymentMode === "DATE" && !data.paymentDueDate) {
      ctx.addIssue({
        code: "custom",
        path: ["paymentDueDate"],
        message: "Укажите дату оплаты",
      });
    }
  });

export const projectUnitsSchema = z.object({
  projectId: z.string().min(1, "Проект не найден"),
  unitsDone: z.coerce
    .number()
    .int()
    .nonnegative("Количество не может быть отрицательным")
    .max(MAX_UNITS_TOTAL, `Не больше ${MAX_UNITS_TOTAL}`),
});

export const extraSchema = z.object({
  id: optionalString,
  projectId: z.string().min(1, "Проект не найден"),
  title: z
    .string()
    .trim()
    .min(1, "Укажите название")
    .max(MAX_TITLE_LENGTH, `Название не длиннее ${MAX_TITLE_LENGTH} символов`),
  amount: z.string().trim().min(1, "Укажите сумму"),
  date: requiredDate,
  note: optionalText(MAX_NOTE_LENGTH, `Заметка не длиннее ${MAX_NOTE_LENGTH} символов`),
});

export const paymentSchema = z.object({
  id: optionalString,
  projectId: z.string().min(1, "Выберите проект"),
  amount: z.string().trim().min(1, "Укажите сумму"),
  currency: z.enum(CURRENCIES),
  fxRate: optionalString,
  paidAt: requiredDate,
  method: z.enum(PAYMENT_METHODS),
  note: optionalText(MAX_NOTE_LENGTH, `Заметка не длиннее ${MAX_NOTE_LENGTH} символов`),
});

export const timeEntrySchema = z.object({
  id: optionalString,
  projectId: z.string().min(1, "Выберите проект"),
  date: requiredDate,
  hours: z.preprocess(
    (value) => (typeof value === "string" ? value.trim().replace(",", ".") : value),
    z.coerce
      .number()
      .finite("Некорректное число часов")
      .positive("Количество должно быть больше нуля")
      .max(MAX_HOURS_PER_ENTRY, `Не больше ${MAX_HOURS_PER_ENTRY} часов за запись`),
  ),
  note: optionalText(MAX_NOTE_LENGTH, `Заметка не длиннее ${MAX_NOTE_LENGTH} символов`),
});

export const revisionSchema = z.object({
  projectId: z.string().min(1, "Проект не найден"),
  roundNumber: z.coerce
    .number()
    .int()
    .positive("Укажите номер круга")
    .max(MAX_REVISION_ROUND, `Не больше ${MAX_REVISION_ROUND}`),
  isPaid: z.enum(["0", "1"]),
  note: optionalText(MAX_NOTE_LENGTH, `Заметка не длиннее ${MAX_NOTE_LENGTH} символов`),
});

export const updateRevisionSchema = revisionSchema.extend({
  id: z.string().min(1, "Круг не найден"),
});

export const closeProjectSchema = z.object({
  id: z.string().min(1, "Проект не найден"),
  recordPayment: z.boolean().optional().default(false),
  method: z.enum(PAYMENT_METHODS).optional().default("TRANSFER"),
  paidAt: optionalDate,
});

export const updateProjectNotesSchema = z.object({
  id: z.string().min(1, "Проект не найден"),
  notes: optionalText(MAX_NOTE_LENGTH, `Заметки не длиннее ${MAX_NOTE_LENGTH} символов`),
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
