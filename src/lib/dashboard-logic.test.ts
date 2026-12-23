import { describe, expect, it } from "vitest";
import { buildDashboardData, sortDebtors, type DashboardProjectLike } from "./dashboard-logic";

const NOW = new Date(2026, 11, 8, 12, 0, 0); // 8 декабря 2026

function makeRow(
  overrides: Partial<DashboardProjectLike> & {
    id: string;
    title?: string;
    status?: string;
    currency?: string;
    deadlineMode?: string;
    deadline?: string | null;
    archivedAt?: number | null;
    archiveReason?: string | null;
    updatedAt?: number;
  },
): DashboardProjectLike {
  return {
    project: {
      id: overrides.id,
      title: overrides.title ?? overrides.id,
      status: overrides.status ?? "IN_PROGRESS",
      currency: overrides.currency ?? "RUB",
      deadlineMode: overrides.deadlineMode ?? "UNKNOWN",
      deadline: overrides.deadline ?? null,
      archivedAt: overrides.archivedAt ?? null,
      archiveReason: overrides.archiveReason ?? null,
      updatedAt: overrides.updatedAt ?? 1_700_000_000_000,
    },
    debtMinor: overrides.debtMinor ?? 0,
    billable: overrides.billable ?? true,
    overdue: overrides.overdue ?? false,
    overdueDays: overrides.overdueDays ?? 0,
  };
}

describe("sortDebtors", () => {
  it("orders overdue first by overdueDays desc, then DELIVERY/COMPLETED, then other active by currency & debt desc", () => {
    const rows = [
      makeRow({
        id: "in-progress-usd",
        status: "IN_PROGRESS",
        currency: "USD",
        debtMinor: 500_000,
      }),
      makeRow({
        id: "review-rub",
        status: "REVIEW",
        currency: "RUB",
        debtMinor: 200_000,
      }),
      makeRow({
        id: "delivery-eur",
        status: "DELIVERY",
        currency: "EUR",
        debtMinor: 100_000,
      }),
      makeRow({
        id: "completed-rub",
        status: "DELIVERY",
        archivedAt: 1_700_000_000_000,
        archiveReason: "COMPLETED",
        currency: "RUB",
        debtMinor: 300_000,
      }),
      makeRow({
        id: "delivery-rub-small",
        status: "DELIVERY",
        currency: "RUB",
        debtMinor: 50_000,
      }),
      makeRow({
        id: "overdue-short",
        status: "IN_PROGRESS",
        currency: "RUB",
        debtMinor: 400_000,
        overdue: true,
        overdueDays: 2,
      }),
      makeRow({
        id: "overdue-long",
        status: "DELIVERY",
        currency: "USD",
        debtMinor: 10_000,
        overdue: true,
        overdueDays: 9,
      }),
    ];

    expect(sortDebtors(rows).map((item) => item.project.id)).toEqual([
      "overdue-long",
      "overdue-short",
      "completed-rub",
      "delivery-rub-small",
      "delivery-eur",
      "review-rub",
      "in-progress-usd",
    ]);
  });
});

describe("buildDashboardData (Variant 2A + 1A)", () => {
  it("separates my work from waiting on clients without duplicating IN_PROGRESS/REVISIONS into awaitingPayment", () => {
    const rows = [
      makeRow({
        id: "work-plain",
        status: "IN_PROGRESS",
        debtMinor: 100_000,
        updatedAt: 200,
      }),
      makeRow({
        id: "revisions-plain",
        status: "REVISIONS",
        debtMinor: 50_000,
        updatedAt: 100,
      }),
      makeRow({
        id: "work-burning",
        status: "IN_PROGRESS",
        deadlineMode: "DATE",
        deadline: "2026-12-10",
        debtMinor: 80_000,
        updatedAt: 50,
      }),
      makeRow({
        id: "work-overdue",
        status: "IN_PROGRESS",
        deadlineMode: "DATE",
        deadline: "2026-12-06",
        debtMinor: 60_000,
        overdue: true,
        overdueDays: 2,
        updatedAt: 10,
      }),
      makeRow({
        id: "delivery-paid",
        status: "DELIVERY",
        debtMinor: 0,
      }),
      makeRow({
        id: "delivery-overpaid",
        status: "DELIVERY",
        debtMinor: -10_000,
      }),
      makeRow({
        id: "delivery-debt",
        status: "DELIVERY",
        debtMinor: 150_000,
      }),
      makeRow({
        id: "completed-debt",
        status: "DELIVERY",
        archivedAt: 1_700_000_000_000,
        archiveReason: "COMPLETED",
        currency: "USD",
        debtMinor: 40_000,
        overdue: true,
        overdueDays: 5,
      }),
      makeRow({
        id: "cancelled-debt",
        status: "DELIVERY",
        archivedAt: 1_700_000_000_000,
        archiveReason: "CANCELLED",
        debtMinor: 999_000,
        billable: false,
      }),
      makeRow({
        id: "discussion-1",
        status: "DISCUSSION",
        debtMinor: 300_000,
        billable: false,
      }),
      makeRow({
        id: "material-1",
        status: "AWAITING_MATERIAL",
        debtMinor: 0,
        billable: false,
      }),
      makeRow({
        id: "review-1",
        status: "REVIEW",
        debtMinor: 70_000,
      }),
    ];

    const data = buildDashboardData(rows, NOW);

    // Левая колонка: производство (просроченный -> горящий -> REVISIONS перед IN_PROGRESS)
    expect(data.inWork.map((r) => r.project.id)).toEqual([
      "work-overdue",
      "work-burning",
      "revisions-plain",
      "work-plain",
    ]);

    // Готовы к закрытию: только DELIVERY с debt <= 0
    expect(data.readyToClose.map((r) => r.project.id)).toEqual([
      "delivery-paid",
      "delivery-overpaid",
    ]);

    // Обсуждения отдельно
    expect(data.discussions.map((r) => r.project.id)).toEqual(["discussion-1"]);

    // Правая колонка: ждут заказчика (REVIEW перед AWAITING_MATERIAL)
    expect(data.awaitingClient.map((r) => r.project.id)).toEqual(["review-1", "material-1"]);

    // Правая колонка: ждут оплаты — только DELIVERY и COMPLETED с долгом (без IN_PROGRESS/REVISIONS/REVIEW)
    expect(data.awaitingPayment.map((r) => r.project.id)).toEqual([
      "completed-debt",
      "delivery-debt",
    ]);

    // Итоговая дебиторка и счётчик всё равно включают все заработанные проекты с долгом
    expect(data.totalDebtorsCount).toBe(7);
    expect(data.debtsByCurrency.RUB).toEqual({
      total: 100_000 + 50_000 + 80_000 + 60_000 + 150_000 + 70_000,
      overdue: 60_000,
      projects: 6,
    });
    expect(data.debtsByCurrency.USD).toEqual({
      total: 40_000,
      overdue: 40_000,
      projects: 1,
    });
    expect(Object.keys(data.debtsByCurrency)).toEqual(["RUB", "USD"]);

    // Верхняя полоса срочного: burning (work-overdue, work-burning) + overduePayments (completed-debt, work-overdue)
    expect(data.burning.map((r) => r.project.id)).toEqual(["work-overdue", "work-burning"]);
    expect(data.overduePayments.map((r) => r.project.id)).toEqual([
      "completed-debt",
      "work-overdue",
    ]);
    expect(data.hasOverdue).toBe(true);
    expect(data.urgentUniqueCount).toBe(3);
  });

  it("handles exact future deadlines before non-dated projects in inWork", () => {
    const rows = [
      makeRow({ id: "no-date", status: "REVISIONS", updatedAt: 999 }),
      makeRow({
        id: "later-date",
        status: "IN_PROGRESS",
        deadlineMode: "DATE",
        deadline: "2026-12-25",
      }),
      makeRow({
        id: "sooner-date",
        status: "IN_PROGRESS",
        deadlineMode: "DATE",
        deadline: "2026-12-18",
      }),
    ];

    const data = buildDashboardData(rows, NOW);
    expect(data.inWork.map((r) => r.project.id)).toEqual(["sooner-date", "later-date", "no-date"]);
    expect(data.burning).toHaveLength(0);
    expect(data.hasOverdue).toBe(false);
    expect(data.urgentUniqueCount).toBe(0);
  });

  it("never places non-billable DISCUSSION/AWAITING_MATERIAL projects into overduePayments", () => {
    const rows = [
      makeRow({
        id: "discussion-overdue-deadline",
        status: "DISCUSSION",
        deadlineMode: "DATE",
        deadline: "2026-12-05",
        debtMinor: 200_000,
        billable: false,
        overdue: false,
        overdueDays: 0,
      }),
    ];

    const data = buildDashboardData(rows, NOW);
    expect(data.burning.map((r) => r.project.id)).toEqual(["discussion-overdue-deadline"]);
    expect(data.overduePayments).toHaveLength(0);
    expect(data.totalDebtorsCount).toBe(0);
    expect(data.hasOverdue).toBe(true);
  });
});
