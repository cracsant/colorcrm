import { PROJECT_STATUSES } from "./constants";
import type { Project } from "./db/schema";
import type { Locale } from "./i18n/types";

/**
 * Сортировка таблицы проектов.
 *
 * Живёт отдельно от запроса и от React по той же причине, что и `derived.ts`:
 * правила неочевидные (валюта, пустые значения, шкала статусов), их надо
 * проверять тестами отдельно от интерфейса.
 */

const SORT_KEYS = [
  "title",
  "client",
  "status",
  "deadline",
  "archivedAt",
  "units",
  "earned",
  "paid",
  "debt",
] as const;

export const ACTIVE_SORT_KEYS = [
  "title",
  "client",
  "status",
  "deadline",
  "units",
  "earned",
  "paid",
  "debt",
] as const;

export const ARCHIVED_SORT_KEYS = [
  "title",
  "client",
  "archivedAt",
  "units",
  "earned",
  "paid",
  "debt",
] as const;

export type SortKey = (typeof SORT_KEYS)[number];
export type SortDir = "asc" | "desc";

export type SortableRow = {
  project: Project;
  earnedMinor: number;
  paidMinor: number;
  debtMinor: number;
};

/** Подписи колонок, по которым можно сортировать. */
const SORT_LABEL: Record<SortKey, string> = {
  title: "Проект",
  client: "Заказчик",
  status: "Статус",
  deadline: "Дедлайн",
  archivedAt: "Дата закрытия",
  units: "Объём",
  earned: "Стоимость",
  paid: "Оплачено",
  debt: "Долг",
};

const SORT_LABEL_EN: Record<SortKey, string> = {
  title: "Project",
  client: "Client",
  status: "Stage",
  deadline: "Deadline",
  archivedAt: "Closed date",
  units: "Scope",
  earned: "Value",
  paid: "Paid",
  debt: "Due",
};

export function getSortLabel(key: SortKey, locale: Locale = "ru"): string {
  return locale === "en" ? SORT_LABEL_EN[key] : SORT_LABEL[key];
}

export function isSortKey(value: string | undefined): value is SortKey {
  return value != null && (SORT_KEYS as readonly string[]).includes(value);
}

export function isSortDir(value: string | undefined): value is SortDir {
  return value === "asc" || value === "desc";
}

/** Числовой вес статуса: порядок работы, а не алфавит по подписям. */
export function statusRank(status: string): number {
  const index = (PROJECT_STATUSES as readonly string[]).indexOf(status);
  return index === -1 ? PROJECT_STATUSES.length : index;
}

/**
 * Сравнение строк с пустыми значениями в конце.
 *
 * Пустое (`null`, `undefined`, `""`) всегда уходит в конец, независимо от
 * направления: при сортировке «по возрастанию» проекты без дедлайна иначе
 * оказались бы первыми и закрыли собой то, ради чего таблицу сортировали.
 */
export function compareOptionalText(a: string | null, b: string | null, dir: SortDir): number {
  const emptyA = a == null || a === "";
  const emptyB = b == null || b === "";
  if (emptyA && emptyB) return 0;
  if (emptyA) return 1;
  if (emptyB) return -1;

  const result = a.localeCompare(b, "ru", { sensitivity: "base" });
  return dir === "asc" ? result : -result;
}

/** Числа в минорных единицах: сравнение без деления, пустое — в конец. */
export function compareOptionalNumber(a: number | null, b: number | null, dir: SortDir): number {
  const emptyA = a == null;
  const emptyB = b == null;
  if (emptyA && emptyB) return 0;
  if (emptyA) return 1;
  if (emptyB) return -1;

  const result = a - b;
  return dir === "asc" ? result : -result;
}

/**
 * Дедлайн: только проекты с режимом `DATE` имеют дату.
 * Формат `YYYY-MM-DD` сравнивается посимвольно — это эквивалентно сравнению дат.
 */
function deadlineValue(project: Project): string | null {
  if (project.deadlineMode !== "DATE") return null;
  return project.deadline ?? null;
}

/** Прогресс объёма: доля закрытых единиц; без объёма — пусто. */
function unitsValue(project: Project): number | null {
  if (!project.unitsTotal || project.unitsTotal <= 0) return null;
  return project.unitsDone / project.unitsTotal;
}

/**
 * Деньги: валюты не смешиваются, поэтому сначала группируем по валюте
 * (порядок валют — как в `CURRENCIES`), внутри группы сравниваем суммы.
 */
const CURRENCY_ORDER = ["RUB", "USD", "EUR"];

function currencyRank(currency: string): number {
  const index = CURRENCY_ORDER.indexOf(currency);
  return index === -1 ? CURRENCY_ORDER.length : index;
}

function moneyValue(row: SortableRow, key: "earned" | "paid" | "debt"): number {
  if (key === "earned") return row.earnedMinor;
  if (key === "paid") return row.paidMinor;
  return row.debtMinor;
}

function compareMoney(
  a: SortableRow,
  b: SortableRow,
  key: "earned" | "paid" | "debt",
  dir: SortDir,
) {
  const currencyDiff = currencyRank(a.project.currency) - currencyRank(b.project.currency);
  if (currencyDiff !== 0) return currencyDiff;

  const result = moneyValue(a, key) - moneyValue(b, key);
  return dir === "asc" ? result : -result;
}

function compareRows(a: SortableRow, b: SortableRow, key: SortKey, dir: SortDir): number {
  switch (key) {
    case "title":
      return compareOptionalText(a.project.title, b.project.title, dir);
    case "client":
      return compareOptionalText(a.project.clientName, b.project.clientName, dir);
    case "status": {
      const result = statusRank(a.project.status) - statusRank(b.project.status);
      return dir === "asc" ? result : -result;
    }
    case "deadline":
      return compareOptionalText(deadlineValue(a.project), deadlineValue(b.project), dir);
    case "archivedAt":
      return compareOptionalNumber(a.project.archivedAt, b.project.archivedAt, dir);
    case "units":
      return compareOptionalNumber(unitsValue(a.project), unitsValue(b.project), dir);
    case "earned":
    case "paid":
    case "debt":
      return compareMoney(a, b, key, dir);
    default:
      return 0;
  }
}

/**
 * Сортирует строки таблицы. Ничего не мутирует: возвращает новый массив.
 *
 * `null` в ключе означает «сортировки нет» — сохраняем исходный порядок
 * (по `updatedAt` убыв., его задаёт запрос).
 */
export function sortRows<T extends SortableRow>(
  rows: T[],
  key: SortKey | null,
  dir: SortDir = "asc",
): T[] {
  if (!key) return rows;
  return [...rows].sort((a, b) => {
    const result = compareRows(a, b, key, dir);
    // При равных значениях порядок стабилен: по названию, чтобы строки
    // не «прыгали» между запросами.
    if (result !== 0) return result;
    return a.project.title.localeCompare(b.project.title, "ru", { sensitivity: "base" });
  });
}

/** Направление по умолчанию при первом клике по заголовку. */
export function defaultDirFor(key: SortKey): SortDir {
  // Текст удобнее читать от «А», числа и даты — от большего/позднего.
  if (key === "title" || key === "client") return "asc";
  return "desc";
}
