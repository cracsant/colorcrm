import { describe, expect, it } from "vitest";
import { daysSince, daysUntil, pluralDays } from "./dates";

const FROM = new Date(2026, 10, 11); // 11 ноября 2026, локальное время

describe("daysUntil", () => {
  it("counts future days", () => {
    expect(daysUntil("2026-11-14", FROM)).toBe(3);
  });

  it("returns zero for today", () => {
    expect(daysUntil("2026-11-11", FROM)).toBe(0);
  });

  it("returns negative for past", () => {
    expect(daysUntil("2026-11-10", FROM)).toBe(-1);
  });

  it("handles month boundary", () => {
    expect(daysUntil("2026-12-01", FROM)).toBe(20);
  });
});

describe("pluralDays", () => {
  it("declines correctly", () => {
    expect(pluralDays(1)).toBe("1 день");
    expect(pluralDays(2)).toBe("2 дня");
    expect(pluralDays(5)).toBe("5 дней");
    expect(pluralDays(11)).toBe("11 дней");
    expect(pluralDays(21)).toBe("21 день");
  });
});

describe("daysSince", () => {
  it("counts whole days from a timestamp", () => {
    const tenDaysAgo = new Date(2026, 10, 1, 14, 30).getTime();
    expect(daysSince(tenDaysAgo, FROM)).toBe(10);
  });

  it("returns zero for the same day", () => {
    expect(daysSince(new Date(2026, 10, 11, 9, 0).getTime(), FROM)).toBe(0);
  });

  it("never returns negative for a future timestamp", () => {
    expect(daysSince(new Date(2026, 10, 20).getTime(), FROM)).toBe(0);
  });

  it("treats an empty timestamp as zero", () => {
    expect(daysSince(0, FROM)).toBe(0);
  });
});
