import { describe, expect, it } from "vitest";
import {
  daysUntil,
  formatDateSmart,
  formatHours,
  formatLocalStamp,
  formatMonthLabel,
  formatTimestampSmart,
  formatTodayHeader,
  parseMonthIso,
  parseYearParam,
  pluralDays,
  pluralEntries,
  pluralExtras,
  pluralHours,
  pluralPayments,
  pluralRevisions,
  shiftMonthIso,
} from "./dates";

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

describe("склонения для частей проекта", () => {
  it("платежи", () => {
    expect(pluralPayments(1)).toBe("1 платёж");
    expect(pluralPayments(2)).toBe("2 платежа");
    expect(pluralPayments(5)).toBe("5 платежей");
    expect(pluralPayments(11)).toBe("11 платежей");
    expect(pluralPayments(21)).toBe("21 платёж");
  });

  it("записи часов", () => {
    expect(pluralEntries(1)).toBe("1 запись");
    expect(pluralEntries(3)).toBe("3 записи");
    expect(pluralEntries(8)).toBe("8 записей");
  });

  it("доплаты и круги", () => {
    expect(pluralExtras(2)).toBe("2 доплаты");
    expect(pluralRevisions(1)).toBe("1 круг");
    expect(pluralRevisions(4)).toBe("4 круга");
  });

  it("часы: целые и дробные", () => {
    expect(pluralHours(1)).toBe("1 час");
    expect(pluralHours(2)).toBe("2 часа");
    expect(pluralHours(12)).toBe("12 часов");
    expect(pluralHours(0.25)).toBe("0,25 часа");
    expect(pluralHours(0.5)).toBe("0,5 часа");
    expect(pluralHours(1.5)).toBe("1,5 часа");
    expect(pluralHours(1.2 + 1.4)).toBe("2,6 часа");
  });

  it("formatHours округляет до 2 знаков без float-артефактов", () => {
    expect(formatHours(1.2 + 1.4)).toBe("2,6");
    expect(formatHours(0.25)).toBe("0,25");
    expect(formatHours(8)).toBe("8");
  });
});

describe("форматирование и сдвиг дат", () => {
  it("formatLocalStamp форматирует локальную дату и время", () => {
    const sample = new Date(2026, 10, 11, 4, 5, 6, 78);
    expect(formatLocalStamp(sample)).toBe("2026-11-11_04-05-06-078");
  });
  it("formatDateSmart опускает текущий год и показывает прошлый", () => {
    expect(formatDateSmart("2026-11-05", 2026)).toMatch(/^5 нояб\.?$/);
    expect(formatDateSmart("2025-11-05", 2026)).toMatch(/^5 нояб\.? 2025$/);
  });

  it("shiftMonthIso корректно переходит через границу года", () => {
    expect(shiftMonthIso("2026-01", -1)).toBe("2025-12");
    expect(shiftMonthIso("2026-12", 1)).toBe("2027-01");
    expect(shiftMonthIso("2026-06", -2)).toBe("2026-04");
  });

  it("formatMonthLabel собирает название месяца и год", () => {
    expect(formatMonthLabel("2026-11")).toBe("Ноябрь 2026");
    expect(formatMonthLabel("2026-01")).toBe("Январь 2026");
    expect(formatMonthLabel("2026-11", "en")).toBe("November 2026");
    expect(formatMonthLabel("2026-01", "en")).toBe("January 2026");
  });

  it("поддерживает английскую локаль en для склонений и дат", () => {
    expect(pluralPayments(1, "en")).toBe("1 payment");
    expect(pluralPayments(2, "en")).toBe("2 payments");
    expect(pluralEntries(1, "en")).toBe("1 entry");
    expect(pluralEntries(3, "en")).toBe("3 entries");
    expect(pluralExtras(2, "en")).toBe("2 extras");
    expect(pluralRevisions(1, "en")).toBe("1 round");
    expect(pluralHours(1, "en")).toBe("1 hr");
    expect(pluralHours(1.5, "en")).toBe("1.5 hrs");
    expect(formatHours(1.5, "en")).toBe("1.5");
    expect(formatDateSmart("2026-11-05", 2026, "en")).toBe("Nov 5");
    expect(formatDateSmart("2025-11-05", 2026, "en")).toBe("Nov 5, 2025");
  });

  it("formatTimestampSmart и formatTodayHeader форматируют даты в RU и EN", () => {
    const sample = new Date(2026, 11, 8, 10, 30); // вторник, 8 декабря 2026
    expect(formatTimestampSmart(sample.getTime(), 2026, "ru")).toMatch(/^8 дек\.?$/);
    expect(formatTimestampSmart(sample.getTime(), 2025, "ru")).toMatch(/^8 дек\.? 2026$/);
    expect(formatTimestampSmart(sample.getTime(), 2026, "en")).toBe("Dec 8");
    expect(formatTimestampSmart(sample.getTime(), 2025, "en")).toBe("Dec 8, 2026");
    expect(formatTimestampSmart(0, 2026, "ru")).toBe("—");

    expect(formatTodayHeader(sample, "ru")).toBe("Вторник, 8 декабря");
    expect(formatTodayHeader(sample, "en")).toBe("Tuesday, Dec 8");
  });

  it("parseMonthIso и parseYearParam валидируют параметры периодов из URL", () => {
    expect(parseMonthIso("2026-01")).toBe("2026-01");
    expect(parseMonthIso("2026-12")).toBe("2026-12");
    expect(parseMonthIso(" 2025-07 ")).toBe("2025-07");
    expect(parseMonthIso("2026-00")).toBeUndefined();
    expect(parseMonthIso("2026-13")).toBeUndefined();
    expect(parseMonthIso("2026-99")).toBeUndefined();
    expect(parseMonthIso("1899-12")).toBeUndefined();
    expect(parseMonthIso("2201-01")).toBeUndefined();
    expect(parseMonthIso("2026-1")).toBeUndefined();
    expect(parseMonthIso("")).toBeUndefined();
    expect(parseMonthIso(undefined)).toBeUndefined();

    expect(parseYearParam("2026")).toBe(2026);
    expect(parseYearParam(" 1999 ")).toBe(1999);
    expect(parseYearParam("1899")).toBeUndefined();
    expect(parseYearParam("2201")).toBeUndefined();
    expect(parseYearParam("26")).toBeUndefined();
    expect(parseYearParam("abcd")).toBeUndefined();
    expect(parseYearParam(null)).toBeUndefined();
  });
});
