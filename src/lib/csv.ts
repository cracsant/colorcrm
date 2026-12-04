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

/**
 * Форматирует сумму для CSV без пробелов разрядов и с запятой — чтобы Excel
 * и Google Sheets распознавали ячейку как число, а не строку.
 */
export function formatCsvAmount(minor: number): string {
  const sign = minor < 0 ? "-" : "";
  const abs = Math.abs(minor);
  const whole = Math.floor(abs / 100);
  const cents = abs % 100;
  return cents === 0 ? `${sign}${whole}` : `${sign}${whole},${String(cents).padStart(2, "0")}`;
}
