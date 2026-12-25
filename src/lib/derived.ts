import { differenceInCalendarDays, parseISO } from "date-fns";
import { BILLABLE_STATUSES } from "./constants";
import { CURRENCIES } from "./money";

type PaymentLike = {
  amountMinor: number;
  currency: string;
  fxRateToProject: number | null;
};

type TimeEntryLike = {
  hours: number;
};

export type PaymentState = "PAID" | "PARTIAL" | "UNPAID";

type BillingLike = {
  billingType: string;
  fixedAmountMinor: number | null;
  hourlyRateMinor: number | null;
};

const DEFAULT_TAX_RATE = 4;

/** Налог НПД с суммы: 4% для физлиц, 6% для юрлиц. */
export function taxMinor(amountMinor: number, entityType: string): number {
  const rate = entityType === "LEGAL" ? 6 : DEFAULT_TAX_RATE;
  return Math.round((amountMinor * rate) / 100);
}

export function taxRatePercent(entityType: string): number {
  return entityType === "LEGAL" ? 6 : DEFAULT_TAX_RATE;
}

/** Налог по фактическим валютам поступлений, отсортированный по порядку CURRENCIES. */
export function taxByCurrency(
  payments: Array<{ amountMinor: number; currency: string }>,
  entityType: string,
): Array<{ currency: string; taxMinor: number }> {
  const byCurrency = new Map<string, number>();
  for (const payment of payments) {
    const prev = byCurrency.get(payment.currency) ?? 0;
    byCurrency.set(payment.currency, prev + taxMinor(payment.amountMinor, entityType));
  }
  return [...byCurrency.entries()]
    .sort((a, b) => currencyRank(a[0]) - currencyRank(b[0]))
    .map(([currency, tax]) => ({ currency, taxMinor: tax }));
}

/** Сумма часов по записям (с округлением от IEEE-754 дрейфа). */
export function hoursTotal(entries: TimeEntryLike[]): number {
  const sum = entries.reduce((acc, entry) => acc + entry.hours, 0);
  return Math.round(sum * 10_000) / 10_000;
}

/** База проекта: фикс или ставка × часы. Доплаты добавляются отдельно. */
export function billingBaseMinor(billing: BillingLike, hours: number): number {
  if (billing.billingType === "HOURLY") {
    const rate = billing.hourlyRateMinor ?? 0;
    if (!Number.isFinite(rate) || !Number.isFinite(hours) || rate <= 0 || hours <= 0) {
      return 0;
    }
    const total = Math.round(rate * hours);
    return Number.isSafeInteger(total) ? total : Number.MAX_SAFE_INTEGER;
  }
  return billing.fixedAmountMinor ?? 0;
}

/** Стоимость проекта: база плюс доплаты. В интерфейсе подписано как «Стоимость». */
export function earnedMinor(billing: BillingLike, hours: number, extrasMinor: number): number {
  return billingBaseMinor(billing, hours) + extrasMinor;
}

/** Эффективная ставка в час для проектов с записанными часами (в минорных единицах). */
export function effectiveHourlyRateMinor(earned: number, hours: number): number | null {
  if (!Number.isFinite(earned) || !Number.isFinite(hours) || earned <= 0 || hours <= 0) {
    return null;
  }
  return Math.round(earned / hours);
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

export function effectiveDueDate(project: {
  paymentMode: string;
  paymentDueDate: string | null;
  deadlineMode: string;
  deadline: string | null;
}): string | null {
  if (project.paymentMode === "DATE" && project.paymentDueDate) return project.paymentDueDate;
  if (project.paymentMode === "FLOATING") return null;
  if (project.deadlineMode === "DATE" && project.deadline) return project.deadline;
  return null;
}

export function isOverdue(debt: number, dueDate: string | null, today: string): boolean {
  if (debt <= 0 || !dueDate) return false;
  return dueDate < today;
}

export function overdueDays(dueDate: string | null, today: string): number {
  if (!dueDate) return 0;
  return Math.max(0, differenceInCalendarDays(parseISO(today), parseISO(dueDate)));
}

/**
 * Проект попадает в дебиторку, если он уже в работе или дальше,
 * либо завершён (с долгом). Отменённые из архива в дебиторку не попадают.
 */
export function isBillable(
  status: string,
  archivedAt: number | null,
  archiveReason?: string | null,
): boolean {
  if (archivedAt != null) {
    if (archiveReason === "CANCELLED") return false;
    if (archiveReason === "COMPLETED") return true;
    return (BILLABLE_STATUSES as readonly string[]).includes(status);
  }
  return (BILLABLE_STATUSES as readonly string[]).includes(status);
}

type TaxablePayment = {
  amountMinor: number;
  currency: string;
  paidAt: string;
  entityType: string;
};

type MonthTotals = { month: number; receivedMinor: number; taxMinor: number };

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

type ProjectMetricsInput = BillingLike & {
  status: string;
  currency: string;
  entityType: string;
  deadlineMode: string;
  deadline: string | null;
  paymentMode: string;
  paymentDueDate: string | null;
  archivedAt: number | null;
  archiveReason: string | null;
};

export type ProjectMetrics = {
  baseMinor: number;
  extrasMinor: number;
  earnedMinor: number;
  paidMinor: number;
  debtMinor: number;
  taxMinor: number;
  paymentState: PaymentState;
  billable: boolean;
  overdue: boolean;
  overdueDays: number;
  hours: number;
};

/** Единый расчёт производных показателей проекта для списков и карточки. */
export function computeProjectMetrics(
  project: ProjectMetricsInput,
  extras: readonly { amountMinor: number }[],
  projectPayments: readonly PaymentLike[],
  projectTime: readonly TimeEntryLike[],
  today: string,
): ProjectMetrics {
  const hours = hoursTotal(projectTime as TimeEntryLike[]);
  const extrasMinor = extras.reduce((sum, item) => sum + item.amountMinor, 0);
  const baseMinor = billingBaseMinor(project, hours);
  const earned = earnedMinor(project, hours, extrasMinor);
  const paid = paidInProjectCurrency(projectPayments as PaymentLike[], project.currency);
  const debt = debtMinor(earned, paid);
  const dueDate = effectiveDueDate(project);
  const billable = isBillable(project.status, project.archivedAt, project.archiveReason);
  const overdue = billable && isOverdue(debt, dueDate, today);

  return {
    baseMinor,
    extrasMinor,
    earnedMinor: earned,
    paidMinor: paid,
    debtMinor: debt,
    taxMinor: taxMinor(paid, project.entityType),
    paymentState: paymentState(earned, paid),
    billable,
    overdue,
    overdueDays: overdue ? overdueDays(dueDate, today) : 0,
    hours,
  };
}
