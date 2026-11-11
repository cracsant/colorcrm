import { describe, expect, it } from "vitest";
import {
  contractAmountMinor,
  debtMinor,
  factDays,
  isOverdue,
  overdueDays,
  paidInProjectCurrency,
  paymentState,
  planDays,
  taxMinor,
  taxRatePercent,
} from "./derived";

describe("contractAmountMinor", () => {
  it("sums items", () => {
    expect(contractAmountMinor([{ amountMinor: 100_000 }, { amountMinor: 50_000 }])).toBe(150_000);
  });

  it("returns zero for empty", () => {
    expect(contractAmountMinor([])).toBe(0);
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

  it("is PAID on payment without a quote", () => {
    expect(paymentState(0, 50_000)).toBe("PAID");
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
});

describe("plan and fact days", () => {
  it("counts only DAY items in plan", () => {
    expect(
      planDays([
        { kind: "DAY", qty: 2 },
        { kind: "FIXED", qty: 1 },
        { kind: "DAY", qty: 0.5 },
      ]),
    ).toBe(2.5);
  });

  it("sums fact days", () => {
    expect(factDays([{ days: 1 }, { days: 0.5 }])).toBe(1.5);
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

  it("treats unknown entity type as legal", () => {
    expect(taxMinor(100_000, "SOMETHING")).toBe(6_000);
  });

  it("returns zero for zero income", () => {
    expect(taxMinor(0, "LEGAL")).toBe(0);
  });

  it("exposes the rate for the UI", () => {
    expect(taxRatePercent("INDIVIDUAL")).toBe(4);
    expect(taxRatePercent("LEGAL")).toBe(6);
  });
});
