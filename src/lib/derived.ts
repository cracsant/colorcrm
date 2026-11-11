export type PaymentLike = {
  amountMinor: number;
  currency: string;
  fxRateToProject: number | null;
};

export type QuoteItemLike = {
  amountMinor: number;
};

export type TimeEntryLike = {
  days: number;
};

export type PaymentState = "PAID" | "PARTIAL" | "UNPAID";

const DEFAULT_TAX_RATE = 6;

/** Налог НПД с суммы: 4% для физлиц, 6% для юрлиц. */
export function taxMinor(amountMinor: number, entityType: string): number {
  const rate = entityType === "INDIVIDUAL" ? 4 : DEFAULT_TAX_RATE;
  return Math.round((amountMinor * rate) / 100);
}

export function taxRatePercent(entityType: string): number {
  return entityType === "INDIVIDUAL" ? 4 : DEFAULT_TAX_RATE;
}

export function contractAmountMinor(items: QuoteItemLike[]): number {
  return items.reduce((sum, item) => sum + item.amountMinor, 0);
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

export function debtMinor(contract: number, paid: number): number {
  return contract - paid;
}

export function paymentState(contract: number, paid: number): PaymentState {
  if (paid >= contract && (contract > 0 || paid > 0)) return "PAID";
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

export function planDays(items: { kind: string; qty: number }[]): number {
  return items.filter((item) => item.kind === "DAY").reduce((sum, item) => sum + item.qty, 0);
}

export function factDays(entries: TimeEntryLike[]): number {
  return entries.reduce((sum, entry) => sum + entry.days, 0);
}
