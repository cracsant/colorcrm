import { BILLABLE_STATUSES } from "./constants";
import { CURRENCIES } from "./money";

export type PaymentLike = {
  amountMinor: number;
  currency: string;
  fxRateToProject: number | null;
};

export type TimeEntryLike = {
  hours: number;
};

export type PaymentState = "PAID" | "PARTIAL" | "UNPAID";

export type BillingLike = {
  billingType: string;
  fixedAmountMinor: number | null;
  hourlyRateMinor: number | null;
};

const DEFAULT_TAX_RATE = 6;

/** Налог НПД с суммы: 4% для физлиц, 6% для юрлиц. */
export function taxMinor(amountMinor: number, entityType: string): number {
  const rate = entityType === "INDIVIDUAL" ? 4 : DEFAULT_TAX_RATE;
  return Math.round((amountMinor * rate) / 100);
}

export function taxRatePercent(entityType: string): number {
  return entityType === "INDIVIDUAL" ? 4 : DEFAULT_TAX_RATE;
}

/** Сумма часов по записям. */
export function hoursTotal(entries: TimeEntryLike[]): number {
  return entries.reduce((sum, entry) => sum + entry.hours, 0);
}

/** База проекта: фикс или ставка × часы. Доплаты добавляются отдельно. */
export function billingBaseMinor(billing: BillingLike, hours: number): number {
  if (billing.billingType === "HOURLY") {
    return Math.round((billing.hourlyRateMinor ?? 0) * hours);
  }
  return billing.fixedAmountMinor ?? 0;
}

/** Стоимость проекта: база плюс доплаты. В интерфейсе подписано как «Стоимость». */
export function earnedMinor(billing: BillingLike, hours: number, extrasMinor: number): number {
  return billingBaseMinor(billing, hours) + extrasMinor;
}

export function paidInProjectCurrency(payments: PaymentLike[], projectCurrency: string): number {
  return payments.reduce((sum, payment) => {
    if (payment.currency === projectCurrency) {
      return sum + payment.amountMinor;
    }
    const rate = payment.fxRateToProject ?? 0;
    return sum + Math.round(payment.amountMinor * rate);
  }, 0);
}

export function debtMinor(earned: number, paid: number): number {
  return earned - paid;
}

export function paymentState(earned: number, paid: number): PaymentState {
  if (paid >= earned && (earned > 0 || paid > 0)) return "PAID";
  if (paid > 0) return "PARTIAL";
  return "UNPAID";
}

export function isOverdue(debt: number, dueDate: string | null, today: string): boolean {
  if (debt <= 0 || !dueDate) return false;
  return dueDate < today;
}

export function overdueDays(dueDate: string | null, today: string): number {
  if (!dueDate) return 0;
  const due = new Date(`${dueDate}T00:00:00`);
  const now = new Date(`${today}T00:00:00`);
  return Math.max(0, Math.round((now.getTime() - due.getTime()) / 86_400_000));
}

/**
 * Проект попадает в дебиторку, если он уже в работе или дальше,
 * либо отправлен в архив с непогашенным долгом.
 */
export function isBillable(status: string, archivedAt: number | null): boolean {
  if (archivedAt != null) return true;
  return (BILLABLE_STATUSES as readonly string[]).includes(status);
}

export type TaxablePayment = {
  amountMinor: number;
  currency: string;
  paidAt: string;
  entityType: string;
};

export type MonthTotals = { month: number; receivedMinor: number; taxMinor: number };

export type YearTotals = {
  currency: string;
  /** Всегда 12 месяцев, с января: пустые месяцы нужны, чтобы таблица не «прыгала». */
  months: MonthTotals[];
  receivedMinor: number;
  taxMinor: number;
};

const MONTHS_IN_YEAR = 12;

function currencyRank(currency: string): number {
  const index = (CURRENCIES as readonly string[]).indexOf(currency);
  return index === -1 ? CURRENCIES.length : index;
}

/**
 * Годовая сводка поступлений и налога: раздельно по валютам, по месяцам.
 * Валюты не смешиваются — итог в одной валюте никогда не складывается с другой.
 */
export function yearTotals(payments: TaxablePayment[], year: number): YearTotals[] {
  const prefix = `${year}-`;
  const byCurrency = new Map<string, YearTotals>();

  for (const payment of payments) {
    if (!payment.paidAt.startsWith(prefix)) continue;
    const monthIndex = Number(payment.paidAt.slice(5, 7)) - 1;
    if (!Number.isInteger(monthIndex) || monthIndex < 0 || monthIndex >= MONTHS_IN_YEAR) continue;

    let bucket = byCurrency.get(payment.currency);
    if (!bucket) {
      bucket = {
        currency: payment.currency,
        months: Array.from({ length: MONTHS_IN_YEAR }, (_, index) => ({
          month: index + 1,
          receivedMinor: 0,
          taxMinor: 0,
        })),
        receivedMinor: 0,
        taxMinor: 0,
      };
      byCurrency.set(payment.currency, bucket);
    }

    const tax = taxMinor(payment.amountMinor, payment.entityType);
    const month = bucket.months[monthIndex];
    month.receivedMinor += payment.amountMinor;
    month.taxMinor += tax;
    bucket.receivedMinor += payment.amountMinor;
    bucket.taxMinor += tax;
  }

  return [...byCurrency.values()].sort(
    (a, b) => currencyRank(a.currency) - currencyRank(b.currency),
  );
}
