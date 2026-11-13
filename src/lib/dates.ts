import { differenceInCalendarDays, format, parseISO, startOfDay } from "date-fns";
import { ru } from "date-fns/locale";

export function todayISO(): string {
  return format(new Date(), "yyyy-MM-dd");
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

/** "3 дня", "1 день", "5 дней" */
export function pluralDays(days: number): string {
  const abs = Math.abs(days) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return `${days} дней`;
  if (last === 1) return `${days} день`;
  if (last >= 2 && last <= 4) return `${days} дня`;
  return `${days} дней`;
}
