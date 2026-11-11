export const CURRENCIES = ["RUB", "USD", "EUR"] as const;
export type Currency = (typeof CURRENCIES)[number];
export type Minor = number;

export const CURRENCY_LABEL: Record<Currency, string> = {
  RUB: "₽",
  USD: "$",
  EUR: "€",
};

const MONEY_RE = /^(-?)(\d+)(?:[.,](\d{1,2}))?$/;

/**
 * Переводит сумму из строки или числа в целые минорные единицы.
 * "1500,50" -> 150050. Бросает ошибку на некорректный ввод.
 */
export function toMinor(input: string | number): number {
  if (typeof input === "number") {
    if (!Number.isFinite(input)) throw new Error("Некорректная сумма");
    return Math.round(input * 100);
  }

  const raw = input.trim().replace(/\s+/g, "");
  if (!raw) throw new Error("Сумма не указана");

  const match = raw.match(MONEY_RE);
  if (!match) throw new Error("Некорректная сумма");

  const [, sign, whole, fraction = ""] = match;
  const minor = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return sign === "-" ? -minor : minor;
}

export function fromMinor(minor: number): number {
  return minor / 100;
}

export function formatMoney(minor: number, currency: Currency): string {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(minor / 100);
}

export function formatAmount(minor: number): string {
  return new Intl.NumberFormat("ru-RU", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(minor / 100);
}

export function isCurrency(value: string): value is Currency {
  return (CURRENCIES as readonly string[]).includes(value);
}
