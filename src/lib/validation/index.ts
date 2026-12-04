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
import { getDictionary, type Locale } from "@/lib/i18n";
import { CURRENCIES, MAX_HOURS_PER_ENTRY } from "@/lib/money";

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

export function getValidationSchemas(locale: Locale = "ru") {
  const v = getDictionary(locale).validation;

  const optionalDate = z
    .string()
    .optional()
    .refine((value) => !value || isValidIsoDate(value), v.invalidDate)
    .transform((value) => (value ? value : undefined));

  const requiredDate = z.string().min(1, v.dateRequired).refine(isValidIsoDate, v.invalidDate);

  const optionalNonNegativeInt = z.preprocess(
    (value) => (value === "" || value == null ? undefined : value),
    z.coerce
      .number()
      .int()
      .nonnegative()
      .max(MAX_DURATION_MINUTES, v.maxNumber(MAX_DURATION_MINUTES))
      .optional(),
  );

  const optionalPositiveInt = z.preprocess(
    (value) => (value === "" || value == null ? undefined : value),
    z.coerce
      .number()
      .int(v.integerRequired)
      .min(1, v.minOne)
      .max(MAX_UNITS_TOTAL, v.maxNumber(MAX_UNITS_TOTAL))
      .optional(),
  );

  const projectSchema = z
    .object({
      title: z
        .string()
        .trim()
        .min(1, v.titleRequired)
        .max(MAX_TITLE_LENGTH, v.titleTooLong(MAX_TITLE_LENGTH)),
      clientName: optionalText(MAX_NAME_LENGTH, v.clientTooLong(MAX_NAME_LENGTH)),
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
      unitsLabel: optionalText(MAX_UNITS_LABEL_LENGTH, v.unitsLabelTooLong(MAX_UNITS_LABEL_LENGTH)),
      unitsTotal: optionalPositiveInt,
      notes: optionalText(MAX_NOTE_LENGTH, v.notesTooLong(MAX_NOTE_LENGTH)),
    })
    .superRefine((data, ctx) => {
      if (data.deadlineMode === "DATE" && !data.deadline) {
        ctx.addIssue({
          code: "custom",
          path: ["deadline"],
          message: v.deadlineRequired,
        });
      }
      if (data.paymentMode === "DATE" && !data.paymentDueDate) {
        ctx.addIssue({
          code: "custom",
          path: ["paymentDueDate"],
          message: v.paymentDueRequired,
        });
      }
    });

  const projectUnitsSchema = z.object({
    projectId: z.string().min(1, v.projectNotFound),
    unitsDone: z.coerce
      .number()
      .int()
      .nonnegative(v.unitsNegative)
      .max(MAX_UNITS_TOTAL, v.maxNumber(MAX_UNITS_TOTAL)),
  });

  const extraSchema = z.object({
    id: optionalString,
    projectId: z.string().min(1, v.projectNotFound),
    title: z
      .string()
      .trim()
      .min(1, v.titleRequired)
      .max(MAX_TITLE_LENGTH, v.titleTooLong(MAX_TITLE_LENGTH)),
    amount: z.string().trim().min(1, v.amountRequired),
    date: requiredDate,
    note: optionalText(MAX_NOTE_LENGTH, v.noteTooLong(MAX_NOTE_LENGTH)),
  });

  const paymentSchema = z.object({
    id: optionalString,
    projectId: z.string().min(1, v.selectProject),
    amount: z.string().trim().min(1, v.amountRequired),
    currency: z.enum(CURRENCIES),
    fxRate: optionalString,
    paidAt: requiredDate,
    method: z.enum(PAYMENT_METHODS),
    note: optionalText(MAX_NOTE_LENGTH, v.noteTooLong(MAX_NOTE_LENGTH)),
  });

  const timeEntrySchema = z.object({
    id: optionalString,
    projectId: z.string().min(1, v.selectProject),
    date: requiredDate,
    hours: z.preprocess(
      (value) => (typeof value === "string" ? value.trim().replace(",", ".") : value),
      z.coerce
        .number()
        .finite(v.invalidHours)
        .positive(v.hoursPositive)
        .max(MAX_HOURS_PER_ENTRY, v.hoursMaxPerEntry(MAX_HOURS_PER_ENTRY)),
    ),
    note: optionalText(MAX_NOTE_LENGTH, v.noteTooLong(MAX_NOTE_LENGTH)),
  });

  const revisionSchema = z.object({
    projectId: z.string().min(1, v.projectNotFound),
    roundNumber: z.coerce
      .number()
      .int()
      .positive(v.roundRequired)
      .max(MAX_REVISION_ROUND, v.maxNumber(MAX_REVISION_ROUND)),
    isPaid: z.enum(["0", "1"]),
    note: optionalText(MAX_NOTE_LENGTH, v.noteTooLong(MAX_NOTE_LENGTH)),
  });

  const updateRevisionSchema = revisionSchema.extend({
    id: z.string().min(1, v.revisionNotFound),
  });

  const closeProjectSchema = z.object({
    id: z.string().min(1, v.projectNotFound),
    recordPayment: z.boolean().optional().default(false),
    method: z.enum(PAYMENT_METHODS).optional().default("TRANSFER"),
    paidAt: optionalDate,
  });

  const updateProjectNotesSchema = z.object({
    id: z.string().min(1, v.projectNotFound),
    notes: optionalText(MAX_NOTE_LENGTH, v.notesTooLong(MAX_NOTE_LENGTH)),
  });

  return {
    projectSchema,
    projectUnitsSchema,
    extraSchema,
    paymentSchema,
    timeEntrySchema,
    revisionSchema,
    updateRevisionSchema,
    closeProjectSchema,
    updateProjectNotesSchema,
  };
}

const ruSchemas = getValidationSchemas("ru");

export const projectSchema = ruSchemas.projectSchema;
export const projectUnitsSchema = ruSchemas.projectUnitsSchema;
export const extraSchema = ruSchemas.extraSchema;
export const paymentSchema = ruSchemas.paymentSchema;
export const timeEntrySchema = ruSchemas.timeEntrySchema;
export const revisionSchema = ruSchemas.revisionSchema;
export const updateRevisionSchema = ruSchemas.updateRevisionSchema;
export const closeProjectSchema = ruSchemas.closeProjectSchema;
export const updateProjectNotesSchema = ruSchemas.updateProjectNotesSchema;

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
