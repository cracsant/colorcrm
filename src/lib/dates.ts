import { differenceInCalendarDays, format, parseISO, startOfDay } from "date-fns";
import { ru } from "date-fns/locale";

export function todayISO(): string {
  return format(new Date(), "yyyy-MM-dd");
}

export function currentMonthIso(): string {
  return todayISO().slice(0, 7);
}

/** Разница в календарных днях: положительная — срок в будущем. */
export function daysUntil(iso: string, from: Date = new Date()): number {
  return differenceInCalendarDays(parseISO(iso), startOfDay(from));
}

export function formatDate(iso: string): string {
  return format(parseISO(iso), "d MMM", { locale: ru });
}

/** Названия месяцев для сводок: январь…декабрь. */
export const MONTH_NAMES = [
  "Январь",
  "Февраль",
  "Март",
  "Апрель",
  "Май",
  "Июнь",
  "Июль",
  "Август",
  "Сентябрь",
  "Октябрь",
  "Ноябрь",
  "Декабрь",
] as const;

/** «Ноябрь» по номеру 11. */
export function monthName(month: number): string {
  return MONTH_NAMES[month - 1] ?? String(month);
}

/** Сколько календарных дней прошло с момента метки (Unix ms). */
export function daysSince(timestampMs: number, from: Date = new Date()): number {
  if (!timestampMs) return 0;
  const then = startOfDay(new Date(timestampMs));
  return Math.max(0, differenceInCalendarDays(startOfDay(from), then));
}

/**
 * Русское склонение по числу: "1 день", "3 дня", "5 дней".
 * Формы передаются в порядке: один, два, много.
 *
 * Не экспортируется: наружу нужны конкретные формы (`pluralPayments` и т.п.),
 * иначе каждый вызов тащит три строки с формами в место использования.
 */
function plural(count: number, one: string, few: string, many: string): string {
  const abs = Math.abs(count) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return `${count} ${many}`;
  if (last === 1) return `${count} ${one}`;
  if (last >= 2 && last <= 4) return `${count} ${few}`;
  return `${count} ${many}`;
}

/** "3 дня", "1 день", "5 дней" */
export function pluralDays(days: number): string {
  return plural(days, "день", "дня", "дней");
}

/** Склонения для частей проекта — нужны в подтверждении удаления. */
export function pluralPayments(count: number): string {
  return plural(count, "платёж", "платежа", "платежей");
}

export function pluralEntries(count: number): string {
  return plural(count, "запись", "записи", "записей");
}

export function pluralExtras(count: number): string {
  return plural(count, "доплата", "доплаты", "доплат");
}

export function pluralRevisions(count: number): string {
  return plural(count, "круг", "круга", "кругов");
}

export function pluralHours(hours: number): string {
  // Часы бывают дробные: «0,5 часа», «12 часов».
  const rounded = Math.round(hours * 10) / 10;
  if (Number.isInteger(rounded)) return plural(rounded, "час", "часа", "часов");
  return `${String(rounded).replace(".", ",")} часа`;
}
