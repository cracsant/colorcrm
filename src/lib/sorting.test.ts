import { describe, expect, it } from "vitest";
import type { Project } from "./db/schema";
import {
  compareOptionalNumber,
  compareOptionalText,
  defaultDirFor,
  isSortDir,
  isSortKey,
  sortRows,
  statusRank,
  type SortableRow,
} from "./sorting";

/** Минимальный проект: всё, что нужно сортировке, остальное — заглушки. */
function project(overrides: Partial<Project> = {}): Project {
  return {
    id: overrides.id ?? "id",
    title: overrides.title ?? "Проект",
    clientName: overrides.clientName ?? null,
    type: "AD",
    status: overrides.status ?? "IN_PROGRESS",
    statusChangedAt: 0,
    currency: overrides.currency ?? "RUB",
    entityType: "LEGAL",
    billingType: "FIXED",
    fixedAmountMinor: null,
    hourlyRateMinor: null,
    deadline: overrides.deadline ?? null,
    deadlineMode: overrides.deadlineMode ?? "DATE",
    paymentDueDate: null,
    paymentMode: "UNKNOWN",
    durationMinutes: null,
    unitsLabel: null,
    unitsTotal: overrides.unitsTotal ?? null,
    unitsDone: overrides.unitsDone ?? 0,
    notes: null,
    createdAt: 0,
    updatedAt: overrides.updatedAt ?? 0,
    archivedAt: overrides.archivedAt ?? null,
    archiveReason: overrides.archiveReason ?? null,
  };
}

function row(overrides: Partial<Project> = {}, money?: Partial<SortableRow>): SortableRow {
  return {
    project: project(overrides),
    earnedMinor: money?.earnedMinor ?? 0,
    paidMinor: money?.paidMinor ?? 0,
    debtMinor: money?.debtMinor ?? 0,
  };
}

const titles = (rows: SortableRow[]) => rows.map((r) => r.project.title);

describe("statusRank", () => {
  it("follows the work scale, not the alphabet", () => {
    expect(statusRank("DISCUSSION")).toBeLessThan(statusRank("IN_PROGRESS"));
    expect(statusRank("IN_PROGRESS")).toBeLessThan(statusRank("DELIVERY"));
  });

  it("puts unknown statuses last", () => {
    expect(statusRank("SOMETHING")).toBeGreaterThan(statusRank("DELIVERY"));
  });
});

describe("compareOptionalText", () => {
  it("sorts alphabetically in Russian", () => {
    expect(compareOptionalText("Альфа", "Бета", "asc")).toBeLessThan(0);
    expect(compareOptionalText("Бета", "Альфа", "asc")).toBeGreaterThan(0);
  });

  it("reverses direction", () => {
    expect(compareOptionalText("Альфа", "Бета", "desc")).toBeGreaterThan(0);
  });

  it("keeps empty values last in both directions", () => {
    expect(compareOptionalText(null, "Альфа", "asc")).toBeGreaterThan(0);
    expect(compareOptionalText(null, "Альфа", "desc")).toBeGreaterThan(0);
    expect(compareOptionalText("Альфа", null, "asc")).toBeLessThan(0);
    expect(compareOptionalText("", "Альфа", "desc")).toBeGreaterThan(0);
  });

  it("treats two empty values as equal", () => {
    expect(compareOptionalText(null, "", "asc")).toBe(0);
  });

  it("ignores case", () => {
    expect(compareOptionalText("альфа", "Альфа", "asc")).toBe(0);
  });
});

describe("compareOptionalNumber", () => {
  it("compares numbers", () => {
    expect(compareOptionalNumber(1, 2, "asc")).toBeLessThan(0);
    expect(compareOptionalNumber(2, 1, "desc")).toBeLessThan(0);
  });

  it("keeps null last in both directions", () => {
    expect(compareOptionalNumber(null, 0, "asc")).toBeGreaterThan(0);
    expect(compareOptionalNumber(null, 0, "desc")).toBeGreaterThan(0);
  });
});

describe("sortRows", () => {
  const rows = [
    row(
      { id: "a", title: "Бета", status: "DELIVERY", clientName: "ООО Ромашка" },
      { earnedMinor: 300_000 },
    ),
    row(
      { id: "b", title: "Альфа", status: "DISCUSSION", clientName: null },
      { earnedMinor: 100_000 },
    ),
    row(
      { id: "c", title: "Гамма", status: "IN_PROGRESS", clientName: "ИП Сидоров" },
      { earnedMinor: 200_000 },
    ),
  ];

  it("returns the same array when no key is given", () => {
    expect(sortRows(rows, null)).toBe(rows);
  });

  it("does not mutate the input", () => {
    const copy = [...rows];
    sortRows(rows, "title", "asc");
    expect(rows).toEqual(copy);
  });

  it("sorts by title", () => {
    expect(titles(sortRows(rows, "title", "asc"))).toEqual(["Альфа", "Бета", "Гамма"]);
    expect(titles(sortRows(rows, "title", "desc"))).toEqual(["Гамма", "Бета", "Альфа"]);
  });

  it("sorts by status along the work scale", () => {
    expect(titles(sortRows(rows, "status", "asc"))).toEqual(["Альфа", "Гамма", "Бета"]);
  });

  it("sorts by money", () => {
    expect(titles(sortRows(rows, "earned", "asc"))).toEqual(["Альфа", "Гамма", "Бета"]);
    expect(titles(sortRows(rows, "earned", "desc"))).toEqual(["Бета", "Гамма", "Альфа"]);
  });

  it("puts rows without client at the end", () => {
    expect(titles(sortRows(rows, "client", "asc"))).toEqual(["Гамма", "Бета", "Альфа"]);
    expect(titles(sortRows(rows, "client", "desc"))).toEqual(["Бета", "Гамма", "Альфа"]);
  });

  it("sorts deadlines by date and keeps floating ones last", () => {
    const withDates = [
      row({ id: "1", title: "Поздний", deadline: "2026-12-01", deadlineMode: "DATE" }),
      row({ id: "2", title: "Плавающий", deadline: null, deadlineMode: "FLOATING" }),
      row({ id: "3", title: "Ранний", deadline: "2026-11-01", deadlineMode: "DATE" }),
    ];
    expect(titles(sortRows(withDates, "deadline", "asc"))).toEqual([
      "Ранний",
      "Поздний",
      "Плавающий",
    ]);
    expect(titles(sortRows(withDates, "deadline", "desc"))).toEqual([
      "Поздний",
      "Ранний",
      "Плавающий",
    ]);
  });

  it("ignores the stored deadline when the mode is not DATE", () => {
    const mixed = [
      row({ id: "1", title: "С датой", deadline: "2026-11-01", deadlineMode: "DATE" }),
      // Дата в поле есть, но режим FLOATING: сортировка обязана её не видеть.
      row({ id: "2", title: "Плавающий", deadline: "2026-10-01", deadlineMode: "FLOATING" }),
    ];
    expect(titles(sortRows(mixed, "deadline", "asc"))).toEqual(["С датой", "Плавающий"]);
  });

  it("sorts units by progress, not by total", () => {
    const units = [
      row({ id: "1", title: "Половина", unitsTotal: 10, unitsDone: 5 }),
      row({ id: "2", title: "Почти", unitsTotal: 6, unitsDone: 5 }),
      row({ id: "3", title: "Без объёма", unitsTotal: null, unitsDone: 0 }),
    ];
    expect(titles(sortRows(units, "units", "asc"))).toEqual(["Половина", "Почти", "Без объёма"]);
    expect(titles(sortRows(units, "units", "desc"))).toEqual(["Почти", "Половина", "Без объёма"]);
  });

  it("keeps currencies apart when sorting money", () => {
    const mixed = [
      row({ id: "1", title: "Доллары", currency: "USD" }, { earnedMinor: 999_999 }),
      row({ id: "2", title: "Рубли", currency: "RUB" }, { earnedMinor: 1_000 }),
      row({ id: "3", title: "Евро", currency: "EUR" }, { earnedMinor: 5_000 }),
    ];
    // RUB, USD, EUR — порядок валют фиксирован, суммы между валютами не сравниваются.
    expect(titles(sortRows(mixed, "earned", "desc"))).toEqual(["Рубли", "Доллары", "Евро"]);
  });

  it("sorts by debt", () => {
    const debts = [
      row({ id: "1", title: "Мало" }, { debtMinor: 1_000 }),
      row({ id: "2", title: "Много" }, { debtMinor: 90_000 }),
      row({ id: "3", title: "Ноль" }, { debtMinor: 0 }),
    ];
    expect(titles(sortRows(debts, "debt", "desc"))).toEqual(["Много", "Мало", "Ноль"]);
  });

  it("sorts by archivedAt and keeps null values last", () => {
    const archived = [
      row({ id: "1", title: "Старый", archivedAt: 1_700_000_000_000 }),
      row({ id: "2", title: "Активный", archivedAt: null }),
      row({ id: "3", title: "Новый", archivedAt: 1_800_000_000_000 }),
    ];
    expect(titles(sortRows(archived, "archivedAt", "desc"))).toEqual([
      "Новый",
      "Старый",
      "Активный",
    ]);
    expect(titles(sortRows(archived, "archivedAt", "asc"))).toEqual([
      "Старый",
      "Новый",
      "Активный",
    ]);
  });

  it("breaks ties by title", () => {
    const ties = [
      row({ id: "1", title: "Вторая" }, { earnedMinor: 100 }),
      row({ id: "2", title: "Первая" }, { earnedMinor: 100 }),
    ];
    expect(titles(sortRows(ties, "earned", "asc"))).toEqual(["Вторая", "Первая"]);
  });
});

describe("defaultDirFor", () => {
  it("starts text ascending and numbers descending", () => {
    expect(defaultDirFor("title")).toBe("asc");
    expect(defaultDirFor("client")).toBe("asc");
    expect(defaultDirFor("earned")).toBe("desc");
    expect(defaultDirFor("deadline")).toBe("desc");
  });
});

describe("guards", () => {
  it("recognises sort keys", () => {
    expect(isSortKey("title")).toBe(true);
    expect(isSortKey("earned")).toBe(true);
    expect(isSortKey("nonsense")).toBe(false);
    expect(isSortKey(undefined)).toBe(false);
  });

  it("recognises directions", () => {
    expect(isSortDir("asc")).toBe(true);
    expect(isSortDir("desc")).toBe(true);
    expect(isSortDir("up")).toBe(false);
  });
});
