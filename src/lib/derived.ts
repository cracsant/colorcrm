import { BILLABLE_STATUSES } from "./constants";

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

/** Заработано: база плюс доплаты. */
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
