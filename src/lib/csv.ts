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
