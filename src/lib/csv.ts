import type { Locale } from "@/lib/i18n";

/**
 * Excel и Google Sheets исполняют ячейки, начинающиеся с =, +, -, @, таба или возврата каретки.
 * Названия проектов и заметки вводит пользователь, поэтому экранируем:
 * апостроф заставляет таблицу показать значение как текст.
 */
const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function escapeCsv(value: string): string {
  const safe = FORMULA_PREFIX.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function csvDelimiter(locale: Locale = "ru"): string {
  return locale === "en" ? "," : ";";
}

/**
 * Форматирует сумму для CSV без пробелов разрядов:
 * для RU — с запятой (под Excel/Мой налог), для EN — с точкой.
 */
export function formatCsvAmount(minor: number, locale: Locale = "ru"): string {
  const sign = minor < 0 ? "-" : "";
  const abs = Math.abs(minor);
  const whole = Math.floor(abs / 100);
  const cents = abs % 100;
  const decimal = locale === "en" ? "." : ",";
  return cents === 0
    ? `${sign}${whole}`
    : `${sign}${whole}${decimal}${String(cents).padStart(2, "0")}`;
}
