import { getDictionary, type Locale } from "@/lib/i18n";

export const PROJECT_TYPES = ["AD", "MUSIC_VIDEO", "FILM", "SERIES", "YOUTUBE", "OTHER"] as const;

export const PROJECT_TYPE_LABEL: Record<string, string> = {
  AD: "Реклама",
  MUSIC_VIDEO: "Клип",
  FILM: "Фильм",
  SERIES: "Сериал",
  YOUTUBE: "YouTube",
  OTHER: "Другое",
};

/** Единая шкала: статус и есть этап работы. */
export const PROJECT_STATUSES = [
  "DISCUSSION",
  "AWAITING_MATERIAL",
  "IN_PROGRESS",
  "REVIEW",
  "REVISIONS",
  "DELIVERY",
] as const;

export const PROJECT_STATUS_LABEL: Record<string, string> = {
  DISCUSSION: "Обсуждение",
  AWAITING_MATERIAL: "Жду материал",
  IN_PROGRESS: "В работе",
  REVIEW: "На проверке",
  REVISIONS: "Правки",
  DELIVERY: "Сдача",
};

/** Активное производство — моя текущая работа. */
export const IN_WORK_STATUSES = ["IN_PROGRESS", "REVISIONS"] as const;

/** Ждут заказчика — я в ожидании ответа или материала. */
export const AWAITING_CLIENT_STATUSES = ["AWAITING_MATERIAL", "REVIEW"] as const;

/** С этого статуса проект считается заработанным и попадает в дебиторку. */
export const BILLABLE_STATUSES = ["IN_PROGRESS", "REVIEW", "REVISIONS", "DELIVERY"] as const;

export const BILLING_TYPES = ["FIXED", "HOURLY"] as const;

export const BILLING_TYPE_LABEL: Record<string, string> = {
  FIXED: "Фикс за проект",
  HOURLY: "Почасовая",
};

export const PAYMENT_METHODS = ["TRANSFER", "CASH", "CRYPTO"] as const;

export const PAYMENT_METHOD_LABEL: Record<string, string> = {
  TRANSFER: "Безналичные",
  CASH: "Наличные",
  CRYPTO: "Крипта",
};

/** Режим срока: конкретная дата, плавающий срок или неизвестен. */
export const DATE_MODES = ["DATE", "FLOATING", "UNKNOWN"] as const;

export const DATE_MODE_LABEL: Record<string, string> = {
  DATE: "Дата",
  FLOATING: "Плавающий",
  UNKNOWN: "Неизвестно",
};

/** Заказчик: физлицо (НПД 4%) или юрлицо (НПД 6%). */
export const ENTITY_TYPES = ["INDIVIDUAL", "LEGAL"] as const;

export const ENTITY_TYPE_LABEL: Record<string, string> = {
  INDIVIDUAL: "Физлицо",
  LEGAL: "Юрлицо",
};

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
