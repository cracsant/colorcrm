import { getDictionary, type Locale } from "@/lib/i18n";

export const PROJECT_TYPES = ["AD", "MUSIC_VIDEO", "FILM", "SERIES", "YOUTUBE", "OTHER"] as const;

/** Единая шкала: статус и есть этап работы. */
export const PROJECT_STATUSES = [
  "DISCUSSION",
  "AWAITING_MATERIAL",
  "IN_PROGRESS",
  "REVIEW",
  "REVISIONS",
  "DELIVERY",
] as const;

/** Единая цветовая точка статуса (6 px) для списков, канбана, поиска и карточки проекта. */
export const STATUS_DOT_CLASS: Record<string, string> = {
  DISCUSSION: "bg-muted",
  AWAITING_MATERIAL: "bg-warning",
  IN_PROGRESS: "bg-accent",
  REVIEW: "bg-warning",
  REVISIONS: "bg-warning",
  DELIVERY: "bg-success",
};

/** Активное производство — моя текущая работа. */
export const IN_WORK_STATUSES = ["IN_PROGRESS", "REVISIONS"] as const;

/** Ждут заказчика — я в ожидании ответа или материала. */
export const AWAITING_CLIENT_STATUSES = ["AWAITING_MATERIAL", "REVIEW"] as const;

/** С этого статуса проект считается заработанным и попадает в дебиторку. */
export const BILLABLE_STATUSES = ["IN_PROGRESS", "REVIEW", "REVISIONS", "DELIVERY"] as const;

export const BILLING_TYPES = ["FIXED", "HOURLY"] as const;

export const PAYMENT_METHODS = ["TRANSFER", "CASH", "CRYPTO"] as const;

/** Режим срока: конкретная дата, плавающий срок или неизвестен. */
export const DATE_MODES = ["DATE", "FLOATING", "UNKNOWN"] as const;

/** Заказчик: физлицо (НПД 4%) или юрлицо (НПД 6%). */
export const ENTITY_TYPES = ["INDIVIDUAL", "LEGAL"] as const;

export type ProjectTab = "active" | "completed" | "archive";

export function getProjectTypeLabel(value: string, locale: Locale = "ru"): string {
  return getDictionary(locale).domain.projectTypes[value] ?? value;
}

export function getProjectStatusLabel(value: string, locale: Locale = "ru"): string {
  return getDictionary(locale).domain.projectStatuses[value] ?? value;
}

export function getShortProjectStatusLabel(value: string, locale: Locale = "ru"): string {
  return getDictionary(locale).domain.shortStatuses[value] ?? getProjectStatusLabel(value, locale);
}

export function getBillingTypeLabel(value: string, locale: Locale = "ru"): string {
  return getDictionary(locale).domain.billingTypes[value] ?? value;
}

export function getPaymentMethodLabel(value: string, locale: Locale = "ru"): string {
  return getDictionary(locale).domain.paymentMethods[value] ?? value;
}

export function getDateModeLabel(value: string, locale: Locale = "ru"): string {
  return getDictionary(locale).domain.dateModes[value] ?? value;
}

export function getEntityTypeLabel(value: string, locale: Locale = "ru"): string {
  return getDictionary(locale).domain.entityTypes[value] ?? value;
}
