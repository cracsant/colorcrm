import { getDictionary, type Locale } from "@/lib/i18n";

export const CURRENCIES = ["RUB", "USD", "EUR"] as const;
export type Currency = (typeof CURRENCIES)[number];

const MONEY_RE = /^(-?)(\d+)(?:[.,](\d{1,2}))?$/;

/**
 * Потолок суммы в минорных единицах — 10 миллиардов в основных.
 *
 * Зачем ограничение. Деньги хранятся как `INTEGER`, а SQLite держит только
 * 64-битные целые: значение больше 2^53−1 JS уже не представляет точно, а число
 * за пределами 64 бит SQLite молча сохранит как `REAL`. Тогда ломается главное
 * правило проекта — «суммы только целые минорные единицы».
 *
 * Почему именно столько. Потолок должен выдерживать не только отдельную сумму,
 * но и производные: ставка × часы и сумма × курс. Границы остальных величин
 * (`MAX_HOURS_PER_ENTRY`, `MAX_FX_RATE`) подобраны так, чтобы произведение
 * с этим потолком оставалось меньше 2^53 и точность не терялась.
 */
export const MAX_AMOUNT_MINOR = 1_000_000_000_000;

/** Часов в одной записи: больше — почти наверняка опечатка. */
export const MAX_HOURS_PER_ENTRY = 1000;

/** Максимум часов на проект: защита от переполнения при расчёте почасовой ставки. */
export const MAX_PROJECT_HOURS = 50_000;

/**
 * Курс валюты к валюте проекта — до 1000.
 *
 * Валют в проекте три — RUB, USD, EUR, — поэтому реальные курсы лежат в пределах
 * сотни. Запас до 1000 оставлен на случай резких скачков, но не больше:
 * `round(amountMinor × fxRate)` должен оставаться точным, а
 * 10^12 × 10^3 = 10^15 < 2^53 ≈ 9.007×10^15 — с запасом.
 * Более высокий курс потребовал бы снизить потолок суммы.
 */
export const MAX_FX_RATE = 1000;

export const AMOUNT_TOO_LARGE = "Сумма слишком большая";

/** Проверка готовой суммы в минорных единицах: границы и целость. */
export function isValidMinor(minor: number): boolean {
  return Number.isSafeInteger(minor) && Math.abs(minor) <= MAX_AMOUNT_MINOR;
}

/**
 * Переводит сумму из строки или числа в целые минорные единицы.
 * "1500,50" -> 150050. Бросает ошибку на некорректный ввод.
 */
export function toMinor(input: string | number, locale: Locale = "ru"): number {
  const { errors } = getDictionary(locale);

  if (typeof input === "number") {
    if (!Number.isFinite(input)) throw new Error(errors.invalidAmount);
    return checkBounds(Math.round(input * 100), locale);
  }

  const raw = input.trim().replace(/\s+/g, "");
  if (!raw) throw new Error(errors.amountNotSpecified);

  const match = raw.match(MONEY_RE);
  if (!match) throw new Error(errors.invalidAmount);

  const [, sign, whole, fraction = ""] = match;
  const minor = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return checkBounds(sign === "-" ? -minor : minor, locale);
}

/**
 * Проверяет результат до возврата. Отдельная функция, чтобы правило было
 * в одном месте: и для строки, и для числа.
 */
function checkBounds(minor: number, locale: Locale = "ru"): number {
  if (!Number.isSafeInteger(minor) || Math.abs(minor) > MAX_AMOUNT_MINOR) {
    throw new Error(getDictionary(locale).errors.amountTooLarge);
  }
  return minor;
}

export function fromMinor(minor: number): number {
  return minor / 100;
}

/**
 * Сколько знаков после запятой показывать: 0, если копеек нет, иначе 2.
 */
function fractionDigits(minor: number): 0 | 2 {
  return minor % 100 === 0 ? 0 : 2;
}

function intlLocale(locale: Locale): string {
  return locale === "en" ? "en-US" : "ru-RU";
}

export function formatMoney(minor: number, currency: Currency, locale: Locale = "ru"): string {
  const digits = fractionDigits(minor);
  return new Intl.NumberFormat(intlLocale(locale), {
    style: "currency",
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(minor / 100);
}

export function formatAmount(minor: number, locale: Locale = "ru"): string {
  const digits = fractionDigits(minor);
  return new Intl.NumberFormat(intlLocale(locale), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(minor / 100);
}

export function isCurrency(value: string): value is Currency {
  return (CURRENCIES as readonly string[]).includes(value);
}
