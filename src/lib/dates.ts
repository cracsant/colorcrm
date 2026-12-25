import { differenceInCalendarDays, format, parseISO, startOfDay } from "date-fns";
import { enUS, ru } from "date-fns/locale";
import type { Locale } from "@/lib/i18n";

export function todayISO(): string {
  return format(new Date(), "yyyy-MM-dd");
}

export function currentMonthIso(): string {
  return todayISO().slice(0, 7);
}

/** Валидирует `YYYY-MM` с календарным месяцем `01..12` и разумным годом `1900..2200`. */
export function parseMonthIso(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(raw.trim());
  if (!match) return undefined;
  const year = Number(match[1]);
  if (year < 1900 || year > 2200) return undefined;
  return `${match[1]}-${match[2]}`;
}

/** Валидирует 4-значный год (`1900..2200`) из query-параметра. */
export function parseYearParam(raw: string | null | undefined): number | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!/^\d{4}$/.test(trimmed)) return undefined;
  const year = Number(trimmed);
  if (year < 1900 || year > 2200) return undefined;
  return year;
}

/** Разница в календарных днях: положительная — срок в будущем. */
export function daysUntil(iso: string, from: Date = new Date()): number {
  return differenceInCalendarDays(parseISO(iso), startOfDay(from));
}

export function formatDate(iso: string, locale: Locale = "ru"): string {
  if (locale === "en") {
    return format(parseISO(iso), "MMM d", { locale: enUS });
  }
  return format(parseISO(iso), "d MMM", { locale: ru });
}

/**
 * Единый читаемый формат даты для журналов и карточки проекта:
 * для текущего года — «5 нояб.» / «Nov 5», для других лет — «5 нояб. 2025» / «Nov 5, 2025».
 */
export function formatDateSmart(
  iso: string,
  currentYear: number = new Date().getFullYear(),
  locale: Locale = "ru",
): string {
  const date = parseISO(iso);
  if (locale === "en") {
    return date.getFullYear() === currentYear
      ? format(date, "MMM d", { locale: enUS })
      : format(date, "MMM d, yyyy", { locale: enUS });
  }
  return date.getFullYear() === currentYear
    ? format(date, "d MMM", { locale: ru })
    : format(date, "d MMM yyyy", { locale: ru });
}

/** Форматирует Unix ms в тот же короткий вид даты («8 дек.» / «Dec 8»). */
export function formatTimestampSmart(
  timestampMs: number,
  currentYear: number = new Date().getFullYear(),
  locale: Locale = "ru",
): string {
  if (!timestampMs) return "—";
  const date = new Date(timestampMs);
  if (Number.isNaN(date.getTime())) return "—";
  if (locale === "en") {
    return date.getFullYear() === currentYear
      ? format(date, "MMM d", { locale: enUS })
      : format(date, "MMM d, yyyy", { locale: enUS });
  }
  return date.getFullYear() === currentYear
    ? format(date, "d MMM", { locale: ru })
    : format(date, "d MMM yyyy", { locale: ru });
}

/** Живая дата для заголовка экрана «Сегодня»: «Вторник, 8 декабря» / «Tuesday, Dec 8». */
export function formatTodayHeader(date: Date = new Date(), locale: Locale = "ru"): string {
  if (locale === "en") {
    return format(date, "EEEE, MMM d", { locale: enUS });
  }
  const raw = format(date, "EEEE, d MMMM", { locale: ru });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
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

/** «Ноябрь 2026» / «November 2026» из `YYYY-MM`. */
export function formatMonthLabel(monthIso: string, locale: Locale = "ru"): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthIso);
  if (!match) return monthIso;
  const monthNum = Number(match[2]);
  return `${monthName(monthNum, locale)} ${match[1]}`;
}

/** Названия месяцев для сводок: январь…декабрь. */
const MONTH_NAMES = [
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

const MONTH_NAMES_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export function getMonthNames(locale: Locale = "ru"): readonly string[] {
  return locale === "en" ? MONTH_NAMES_EN : MONTH_NAMES;
}

/** «Ноябрь» / «November» по номеру 11. */
export function monthName(month: number, locale: Locale = "ru"): string {
  const names = getMonthNames(locale);
  return names[month - 1] ?? String(month);
}

/**
 * Русское склонение по числу: "1 день", "3 дня", "5 дней".
 * Формы передаются в порядке: один, два, много.
 */
function pluralRu(count: number, one: string, few: string, many: string): string {
  const abs = Math.abs(count) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return `${count} ${many}`;
  if (last === 1) return `${count} ${one}`;
  if (last >= 2 && last <= 4) return `${count} ${few}`;
  return `${count} ${many}`;
}

function pluralEn(count: number, singular: string, pluralForm: string): string {
  return Math.abs(count) === 1 ? `${count} ${singular}` : `${count} ${pluralForm}`;
}

/** "3 дня", "1 день", "5 дней" / "3 days", "1 day" */
export function pluralDays(days: number, locale: Locale = "ru"): string {
  return locale === "en" ? pluralEn(days, "day", "days") : pluralRu(days, "день", "дня", "дней");
}

/** Склонения для частей проекта — нужны в подтверждении удаления. */
export function pluralPayments(count: number, locale: Locale = "ru"): string {
  return locale === "en"
    ? pluralEn(count, "payment", "payments")
    : pluralRu(count, "платёж", "платежа", "платежей");
}

export function pluralEntries(count: number, locale: Locale = "ru"): string {
  return locale === "en"
    ? pluralEn(count, "entry", "entries")
    : pluralRu(count, "запись", "записи", "записей");
}

export function pluralExtras(count: number, locale: Locale = "ru"): string {
  return locale === "en"
    ? pluralEn(count, "extra", "extras")
    : pluralRu(count, "доплата", "доплаты", "доплат");
}

export function pluralRevisions(count: number, locale: Locale = "ru"): string {
  return locale === "en"
    ? pluralEn(count, "round", "rounds")
    : pluralRu(count, "круг", "круга", "кругов");
}

export function pluralProjects(count: number, locale: Locale = "ru"): string {
  return locale === "en"
    ? pluralEn(count, "project", "projects")
    : pluralRu(count, "проект", "проекта", "проектов");
}

export function pluralHours(hours: number, locale: Locale = "ru"): string {
  const rounded = Math.round(hours * 100) / 100;
  if (locale === "en") {
    if (Math.abs(rounded) === 1) return `${rounded} hr`;
    return `${rounded} hrs`;
  }
  if (Number.isInteger(rounded)) return pluralRu(rounded, "час", "часа", "часов");
  return `${String(rounded).replace(".", ",")} часа`;
}

/** Форматирует часы без IEEE-754 хвостов (до 2 знаков после запятой). */
export function formatHours(hours: number, locale: Locale = "ru"): string {
  const rounded = Math.round(hours * 100) / 100;
  const raw = String(rounded);
  return locale === "en" ? raw : raw.replace(".", ",");
}

/** Локальная метка времени (по TZ процесса) для имён резервных копий. */
export function formatLocalStamp(date: Date = new Date()): string {
  return format(date, "yyyy-MM-dd_HH-mm-ss-SSS");
}
