import { describe, expect, it } from "vitest";
import {
  appendProjectOptionIfMissing,
  filterProjectOptions,
  type ProjectOption,
} from "./project-options";

const OPTIONS: ProjectOption[] = [
  { id: "a", title: "Active", currency: "RUB", group: "active", archiveReason: null },
  { id: "d", title: "Completed Debt", currency: "USD", group: "debt", archiveReason: "COMPLETED" },
  { id: "c", title: "Completed Paid", currency: "RUB", group: "other", archiveReason: "COMPLETED" },
  { id: "x", title: "Cancelled", currency: "EUR", group: "other", archiveReason: "CANCELLED" },
];

describe("filterProjectOptions", () => {
  it("returns all items in all mode", () => {
    expect(filterProjectOptions(OPTIONS, "all").map((item) => item.id)).toEqual([
      "a",
      "d",
      "c",
      "x",
    ]);
  });

  it("includes active, debt, and explicitly requested project in payment mode", () => {
    expect(filterProjectOptions(OPTIONS, "payment").map((item) => item.id)).toEqual(["a", "d"]);
    expect(filterProjectOptions(OPTIONS, "payment", "c").map((item) => item.id)).toEqual([
      "a",
      "d",
      "c",
    ]);
  });

  it("includes active, completed, and explicitly requested project in time mode", () => {
    expect(filterProjectOptions(OPTIONS, "time").map((item) => item.id)).toEqual(["a", "d", "c"]);
    expect(filterProjectOptions(OPTIONS, "time", "x").map((item) => item.id)).toEqual([
      "a",
      "d",
      "c",
      "x",
    ]);
  });
});

describe("appendProjectOptionIfMissing", () => {
  it("appends fallback option only when id is absent", () => {
    const known = new Set(["a", "d"]);
    const base = OPTIONS.slice(0, 2);

    expect(appendProjectOptionIfMissing(base, known, OPTIONS[0])).toBe(base);
    expect(appendProjectOptionIfMissing(base, known, undefined)).toBe(base);

    const extended = appendProjectOptionIfMissing(base, known, OPTIONS[2]);
    expect(extended.map((item) => item.id)).toEqual(["a", "d", "c"]);
  });
});
