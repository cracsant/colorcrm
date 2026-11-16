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
  unitsTotal: optionalNonNegativeInt,
  notes: optionalText(MAX_NOTE_LENGTH, `Заметки не длиннее ${MAX_NOTE_LENGTH} символов`),
});

export const projectUnitsSchema = z.object({
  projectId: z.string().min(1, "Проект не найден"),
  unitsDone: z.coerce.number().int().nonnegative("Количество не может быть отрицательным"),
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
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Укажите дату"),
  note: optionalText(MAX_NOTE_LENGTH, `Заметка не длиннее ${MAX_NOTE_LENGTH} символов`),
});

export const paymentSchema = z.object({
  id: optionalString,
  projectId: z.string().min(1, "Выберите проект"),
  amount: z.string().trim().min(1, "Укажите сумму"),
  currency: z.enum(CURRENCIES),
  fxRate: optionalString,
  paidAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Укажите дату"),
  method: z.enum(PAYMENT_METHODS),
  note: optionalText(MAX_NOTE_LENGTH, `Заметка не длиннее ${MAX_NOTE_LENGTH} символов`),
});

export const timeEntrySchema = z.object({
  id: optionalString,
  projectId: z.string().min(1, "Выберите проект"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Укажите дату"),
  hours: z.coerce
    .number()
    .positive("Количество должно быть больше нуля")
    .max(MAX_HOURS_PER_ENTRY, `Не больше ${MAX_HOURS_PER_ENTRY} часов за запись`),
  note: optionalText(MAX_NOTE_LENGTH, `Заметка не длиннее ${MAX_NOTE_LENGTH} символов`),
});

export const revisionSchema = z.object({
  projectId: z.string().min(1, "Проект не найден"),
  roundNumber: z.coerce.number().int().positive("Укажите номер круга"),
  isPaid: z.enum(["0", "1"]),
  note: optionalText(MAX_NOTE_LENGTH, `Заметка не длиннее ${MAX_NOTE_LENGTH} символов`),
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
