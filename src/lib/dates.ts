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

/** "3 дня", "1 день", "5 дней" */
export function pluralDays(days: number): string {
  const abs = Math.abs(days) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return `${days} дней`;
  if (last === 1) return `${days} день`;
  if (last >= 2 && last <= 4) return `${days} дня`;
  return `${days} дней`;
}
