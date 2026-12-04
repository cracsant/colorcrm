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

/**
 * Единый читаемый формат даты для журналов и карточки проекта:
 * для текущего года — «5 нояб.», для других лет — «5 нояб. 2025».
 */
export function formatDateSmart(
  iso: string,
  currentYear: number = new Date().getFullYear(),
): string {
  const date = parseISO(iso);
  return date.getFullYear() === currentYear
    ? format(date, "d MMM", { locale: ru })
    : format(date, "d MMM yyyy", { locale: ru });
}

/** Сдвиг месяца `YYYY-MM` на `delta` месяцев (например, -1 или +1). */
export function shiftMonthIso(monthIso: string, delta: number): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthIso);
  if (!match) return currentMonthIso();
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const shifted = new Date(year, monthIndex + delta, 1);
  return format(shifted, "yyyy-MM");
}

/** «Ноябрь 2026» из `YYYY-MM`. */
export function formatMonthLabel(monthIso: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthIso);
  if (!match) return monthIso;
  const monthNum = Number(match[2]);
  return `${monthName(monthNum)} ${match[1]}`;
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
  // Часы бывают дробные: «0,25 часа», «0,5 часа», «12 часов».
  const rounded = Math.round(hours * 100) / 100;
  if (Number.isInteger(rounded)) return plural(rounded, "час", "часа", "часов");
  return `${String(rounded).replace(".", ",")} часа`;
}

/** Форматирует часы без IEEE-754 хвостов (до 2 знаков после запятой). */
export function formatHours(hours: number): string {
  const rounded = Math.round(hours * 100) / 100;
  return String(rounded).replace(".", ",");
}

/** Локальная метка времени (по TZ процесса) для имён резервных копий. */
export function formatLocalStamp(date: Date = new Date()): string {
  return format(date, "yyyy-MM-dd_HH-mm-ss-SSS");
}
