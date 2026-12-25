import { describe, expect, it } from "vitest";
import {
  billingBaseMinor,
  computeProjectMetrics,
  debtMinor,
  earnedMinor,
  effectiveDueDate,
  effectiveHourlyRateMinor,
  hoursTotal,
  isBillable,
  isOverdue,
  overdueDays,
  paidInProjectCurrency,
  paymentState,
  taxByCurrency,
  taxMinor,
  taxRatePercent,
  yearTotals,
} from "./derived";

describe("billingBaseMinor", () => {
  it("returns fixed amount for FIXED billing", () => {
    expect(
      billingBaseMinor(
        { billingType: "FIXED", fixedAmountMinor: 15_000_000, hourlyRateMinor: null },
        24,
      ),
    ).toBe(15_000_000);
  });

  it("multiplies rate by hours for HOURLY billing", () => {
    expect(
      billingBaseMinor(
        { billingType: "HOURLY", fixedAmountMinor: null, hourlyRateMinor: 250_000 },
        24,
      ),
    ).toBe(6_000_000);
  });

  it("supports fractional hours", () => {
    expect(
      billingBaseMinor(
        { billingType: "HOURLY", fixedAmountMinor: null, hourlyRateMinor: 250_000 },
        2.5,
      ),
    ).toBe(625_000);
  });

  it("returns zero hourly billing without hours", () => {
    expect(
      billingBaseMinor(
        { billingType: "HOURLY", fixedAmountMinor: null, hourlyRateMinor: 250_000 },
        0,
      ),
    ).toBe(0);
  });

  it("returns zero fixed billing without amount", () => {
    expect(
      billingBaseMinor({ billingType: "FIXED", fixedAmountMinor: null, hourlyRateMinor: null }, 10),
    ).toBe(0);
  });

  it("guards negative, non-finite, and overflowing hourly calculations", () => {
    expect(
      billingBaseMinor(
        { billingType: "HOURLY", fixedAmountMinor: null, hourlyRateMinor: 250_000 },
        -5,
      ),
    ).toBe(0);
    expect(
      billingBaseMinor(
        { billingType: "HOURLY", fixedAmountMinor: null, hourlyRateMinor: 250_000 },
        Number.NaN,
      ),
    ).toBe(0);
    expect(
      billingBaseMinor(
        { billingType: "HOURLY", fixedAmountMinor: null, hourlyRateMinor: 1_000_000_000_000 },
        50_000,
      ),
    ).toBe(Number.MAX_SAFE_INTEGER);
  });
});

describe("earnedMinor", () => {
  it("adds extras to fixed base", () => {
    expect(
      earnedMinor(
        { billingType: "FIXED", fixedAmountMinor: 15_000_000, hourlyRateMinor: null },
        0,
        2_500_000,
      ),
    ).toBe(17_500_000);
  });

  it("adds extras to hourly base", () => {
    expect(
      earnedMinor(
        { billingType: "HOURLY", fixedAmountMinor: null, hourlyRateMinor: 250_000 },
        8,
        1_000_000,
      ),
    ).toBe(3_000_000);
  });

  it("returns zero without billing and extras", () => {
    expect(
      earnedMinor({ billingType: "FIXED", fixedAmountMinor: null, hourlyRateMinor: null }, 0, 0),
    ).toBe(0);
  });
});

describe("effectiveHourlyRateMinor", () => {
  it("divides earned amount by hours and rounds to minor units", () => {
    expect(effectiveHourlyRateMinor(15_000_000, 10)).toBe(1_500_000);
    expect(effectiveHourlyRateMinor(100_000, 3)).toBe(33_333);
  });

  it("returns null when earned or hours are non-positive or non-finite", () => {
    expect(effectiveHourlyRateMinor(0, 10)).toBeNull();
    expect(effectiveHourlyRateMinor(100_000, 0)).toBeNull();
    expect(effectiveHourlyRateMinor(-50_000, 5)).toBeNull();
    expect(effectiveHourlyRateMinor(100_000, Number.NaN)).toBeNull();
  });
});

describe("hoursTotal", () => {
  it("sums hours without float drift", () => {
    expect(hoursTotal([{ hours: 8 }, { hours: 4 }, { hours: 0.5 }])).toBe(12.5);
    expect(hoursTotal([{ hours: 1.2 }, { hours: 1.4 }])).toBe(2.6);
  });

  it("returns zero for empty", () => {
    expect(hoursTotal([])).toBe(0);
  });
});

describe("paidInProjectCurrency", () => {
  it("sums same-currency payments", () => {
    const paid = paidInProjectCurrency(
      [
        { amountMinor: 100_000, currency: "RUB", fxRateToProject: null },
        { amountMinor: 50_000, currency: "RUB", fxRateToProject: null },
      ],
      "RUB",
    );
    expect(paid).toBe(150_000);
  });

  it("converts different currency by rate", () => {
    const paid = paidInProjectCurrency(
      [{ amountMinor: 1_000, currency: "USD", fxRateToProject: 90 }],
      "RUB",
    );
    expect(paid).toBe(90_000);
  });

  it("treats missing rate as zero", () => {
    const paid = paidInProjectCurrency(
      [{ amountMinor: 1_000, currency: "USD", fxRateToProject: null }],
      "RUB",
    );
    expect(paid).toBe(0);
  });
});

describe("debtMinor", () => {
  it("returns remaining debt", () => {
    expect(debtMinor(150_000, 100_000)).toBe(50_000);
  });

  it("returns negative on overpayment", () => {
    expect(debtMinor(100_000, 120_000)).toBe(-20_000);
  });
});

describe("paymentState", () => {
  it("is UNPAID without payments", () => {
    expect(paymentState(100_000, 0)).toBe("UNPAID");
  });

  it("is PARTIAL on partial payment", () => {
    expect(paymentState(100_000, 40_000)).toBe("PARTIAL");
  });

  it("is PAID on full payment", () => {
    expect(paymentState(100_000, 100_000)).toBe("PAID");
  });

  it("is PAID on overpayment", () => {
    expect(paymentState(100_000, 120_000)).toBe("PAID");
  });

  it("is UNPAID when both are zero", () => {
    expect(paymentState(0, 0)).toBe("UNPAID");
  });

  it("is PAID on payment without earnings", () => {
    expect(paymentState(0, 50_000)).toBe("PAID");
  });
});

describe("isBillable", () => {
  it("is false before work starts", () => {
    expect(isBillable("DISCUSSION", null)).toBe(false);
    expect(isBillable("AWAITING_MATERIAL", null)).toBe(false);
  });

  it("is true from work onward", () => {
    expect(isBillable("IN_PROGRESS", null)).toBe(true);
    expect(isBillable("REVIEW", null)).toBe(true);
    expect(isBillable("REVISIONS", null)).toBe(true);
    expect(isBillable("DELIVERY", null)).toBe(true);
  });

  it("handles legacy archived projects without archiveReason via status", () => {
    expect(isBillable("DISCUSSION", 1_700_000_000_000)).toBe(false);
    expect(isBillable("DELIVERY", 1_700_000_000_000)).toBe(true);
    expect(isBillable("IN_PROGRESS", 1_700_000_000_000, null)).toBe(true);
  });

  it("is true for completed projects regardless of status", () => {
    expect(isBillable("DISCUSSION", 1_700_000_000_000, "COMPLETED")).toBe(true);
    expect(isBillable("DELIVERY", 1_700_000_000_000, "COMPLETED")).toBe(true);
  });

  it("is false for cancelled archived projects", () => {
    expect(isBillable("DELIVERY", 1_700_000_000_000, "CANCELLED")).toBe(false);
    expect(isBillable("IN_PROGRESS", 1_700_000_000_000, "CANCELLED")).toBe(false);
  });
});

describe("isOverdue", () => {
  it("is false without debt", () => {
    expect(isOverdue(0, "2026-11-01", "2026-11-11")).toBe(false);
  });

  it("is false before due date", () => {
    expect(isOverdue(10_000, "2026-11-14", "2026-11-11")).toBe(false);
  });

  it("is false on due date", () => {
    expect(isOverdue(10_000, "2026-11-11", "2026-11-11")).toBe(false);
  });

  it("is true after due date", () => {
    expect(isOverdue(10_000, "2026-11-10", "2026-11-11")).toBe(true);
  });

  it("is false without due date", () => {
    expect(isOverdue(10_000, null, "2026-11-11")).toBe(false);
  });
});

describe("overdueDays", () => {
  it("counts days after due date", () => {
    expect(overdueDays("2026-11-01", "2026-11-11")).toBe(10);
  });

  it("returns zero before due date", () => {
    expect(overdueDays("2026-11-20", "2026-11-11")).toBe(0);
  });

  it("counts calendar days across month/DST boundaries", () => {
    expect(overdueDays("2026-03-28", "2026-03-30")).toBe(2);
    expect(overdueDays("2026-10-24", "2026-10-26")).toBe(2);
  });
});

describe("taxMinor", () => {
  it("takes 4% from individuals", () => {
    expect(taxMinor(100_000, "INDIVIDUAL")).toBe(4_000);
  });

  it("takes 6% from legal entities", () => {
    expect(taxMinor(100_000, "LEGAL")).toBe(6_000);
  });

  it("rounds to whole minor units", () => {
    expect(taxMinor(33_333, "LEGAL")).toBe(2_000);
    expect(taxMinor(1, "INDIVIDUAL")).toBe(0);
  });

  it("treats unknown entity type as individual (default 4%)", () => {
    expect(taxMinor(100_000, "SOMETHING")).toBe(4_000);
    expect(taxRatePercent("SOMETHING")).toBe(4);
  });

  it("returns zero for zero income", () => {
    expect(taxMinor(0, "LEGAL")).toBe(0);
  });

  it("exposes the rate for the UI", () => {
    expect(taxRatePercent("INDIVIDUAL")).toBe(4);
    expect(taxRatePercent("LEGAL")).toBe(6);
  });
});

describe("yearTotals", () => {
  const payments = [
    { amountMinor: 100_000, currency: "RUB", paidAt: "2026-01-15", entityType: "LEGAL" },
    { amountMinor: 50_000, currency: "RUB", paidAt: "2026-01-20", entityType: "INDIVIDUAL" },
    { amountMinor: 200_000, currency: "RUB", paidAt: "2026-11-05", entityType: "LEGAL" },
    { amountMinor: 90_000, currency: "USD", paidAt: "2026-03-01", entityType: "INDIVIDUAL" },
    { amountMinor: 999_900, currency: "RUB", paidAt: "2025-12-31", entityType: "LEGAL" },
    { amountMinor: 111_100, currency: "EUR", paidAt: "2027-01-02", entityType: "LEGAL" },
  ];

  it("returns 12 months for every currency present in the year", () => {
    const totals = yearTotals(payments, 2026);
    expect(totals.map((row) => row.currency)).toEqual(["RUB", "USD"]);
    for (const row of totals) expect(row.months).toHaveLength(12);
  });

  it("sums payments into their month", () => {
    const rub = yearTotals(payments, 2026).find((row) => row.currency === "RUB")!;
    expect(rub.months[0].receivedMinor).toBe(150_000);
    expect(rub.months[10].receivedMinor).toBe(200_000);
    expect(rub.months[5].receivedMinor).toBe(0);
  });

  it("computes tax per payment by entity type", () => {
    const rub = yearTotals(payments, 2026).find((row) => row.currency === "RUB")!;
    // 100 000 × 6% + 50 000 × 4%
    expect(rub.months[0].taxMinor).toBe(6_000 + 2_000);
    expect(rub.months[10].taxMinor).toBe(12_000);
  });

  it("ignores other years", () => {
    const rub = yearTotals(payments, 2026).find((row) => row.currency === "RUB")!;
    expect(rub.receivedMinor).toBe(350_000);
    expect(yearTotals(payments, 2026).map((row) => row.currency)).not.toContain("EUR");
  });

  it("keeps currencies apart", () => {
    const usd = yearTotals(payments, 2026).find((row) => row.currency === "USD")!;
    expect(usd.receivedMinor).toBe(90_000);
    expect(usd.months[2].taxMinor).toBe(3_600);
  });

  it("returns empty list for a year without payments", () => {
    expect(yearTotals(payments, 2024)).toEqual([]);
  });
});

describe("effectiveDueDate", () => {
  it("uses paymentDueDate when paymentMode is DATE", () => {
    expect(
      effectiveDueDate({
        paymentMode: "DATE",
        paymentDueDate: "2026-12-10",
        deadlineMode: "DATE",
        deadline: "2026-12-01",
      }),
    ).toBe("2026-12-10");
  });

  it("returns null for FLOATING paymentMode even when deadline is DATE", () => {
    expect(
      effectiveDueDate({
        paymentMode: "FLOATING",
        paymentDueDate: null,
        deadlineMode: "DATE",
        deadline: "2026-12-01",
      }),
    ).toBeNull();
  });

  it("falls back to deadline when paymentMode is UNKNOWN and deadlineMode is DATE", () => {
    expect(
      effectiveDueDate({
        paymentMode: "UNKNOWN",
        paymentDueDate: null,
        deadlineMode: "DATE",
        deadline: "2026-12-01",
      }),
    ).toBe("2026-12-01");
  });

  it("returns null when both are UNKNOWN/FLOATING", () => {
    expect(
      effectiveDueDate({
        paymentMode: "UNKNOWN",
        paymentDueDate: null,
        deadlineMode: "FLOATING",
        deadline: null,
      }),
    ).toBeNull();
  });
});

describe("taxByCurrency", () => {
  it("aggregates tax per actual payment currency in CURRENCIES order", () => {
    const result = taxByCurrency(
      [
        { amountMinor: 100_000, currency: "USD" },
        { amountMinor: 50_000, currency: "RUB" },
        { amountMinor: 25_000, currency: "RUB" },
      ],
      "LEGAL",
    );
    expect(result).toEqual([
      { currency: "RUB", taxMinor: 4_500 },
      { currency: "USD", taxMinor: 6_000 },
    ]);
  });

  it("returns empty array when no payments exist", () => {
    expect(taxByCurrency([], "INDIVIDUAL")).toEqual([]);
  });
});

describe("computeProjectMetrics", () => {
  const baseProject = {
    status: "IN_PROGRESS",
    currency: "RUB",
    entityType: "LEGAL",
    billingType: "HOURLY",
    fixedAmountMinor: null,
    hourlyRateMinor: 500_000,
    deadlineMode: "DATE",
    deadline: "2026-12-20",
    paymentMode: "UNKNOWN",
    paymentDueDate: null,
    archivedAt: null,
    archiveReason: null,
  };

  it("computes hourly base, extras, FX payment, tax, debt, and overdue consistently", () => {
    const metrics = computeProjectMetrics(
      baseProject,
      [{ amountMinor: 200_000 }],
      [{ amountMinor: 10_000, currency: "USD", fxRateToProject: 90 }],
      [{ hours: 0.1 }, { hours: 0.2 }, { hours: 1.7 }],
      "2026-12-23",
    );
    expect(metrics.hours).toBe(2);
    expect(metrics.baseMinor).toBe(1_000_000);
    expect(metrics.extrasMinor).toBe(200_000);
    expect(metrics.earnedMinor).toBe(1_200_000);
    expect(metrics.paidMinor).toBe(900_000);
    expect(metrics.debtMinor).toBe(300_000);
    expect(metrics.taxMinor).toBe(54_000);
    expect(metrics.paymentState).toBe("PARTIAL");
    expect(metrics.billable).toBe(true);
    expect(metrics.overdue).toBe(true);
    expect(metrics.overdueDays).toBe(3);
  });

  it("never marks non-billable DISCUSSION project as payment-overdue", () => {
    const metrics = computeProjectMetrics(
      { ...baseProject, status: "DISCUSSION", billingType: "FIXED", fixedAmountMinor: 500_000 },
      [],
      [],
      [],
      "2026-12-23",
    );
    expect(metrics.billable).toBe(false);
    expect(metrics.overdue).toBe(false);
    expect(metrics.overdueDays).toBe(0);
  });
});
