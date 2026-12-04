import { describe, expect, it } from "vitest";
import {
  AMOUNT_TOO_LARGE,
  formatAmount,
  isValidMinor,
  MAX_AMOUNT_MINOR,
  MAX_FX_RATE,
  MAX_HOURS_PER_ENTRY,
  formatMoney,
  fromMinor,
  toMinor,
} from "./money";

describe("toMinor", () => {
  it("parses integer", () => {
    expect(toMinor("1500")).toBe(150_000);
  });

  it("parses decimal with dot", () => {
    expect(toMinor("1500.50")).toBe(150_050);
  });

  it("parses decimal with comma", () => {
    expect(toMinor("1500,5")).toBe(150_050);
  });

  it("parses single decimal digit", () => {
    expect(toMinor("0.05")).toBe(5);
  });

  it("parses zero", () => {
    expect(toMinor("0")).toBe(0);
  });

  it("parses negative", () => {
    expect(toMinor("-10.25")).toBe(-1_025);
  });

  it("ignores spaces", () => {
    expect(toMinor("1 500,50")).toBe(150_050);
  });

  it("rejects empty string", () => {
    expect(() => toMinor("")).toThrow();
  });

  it("rejects garbage", () => {
    expect(() => toMinor("abc")).toThrow();
  });

  it("rejects more than two decimals", () => {
    expect(() => toMinor("10.123")).toThrow();
  });

  it("rejects non-finite numbers", () => {
    expect(() => toMinor(Number.NaN)).toThrow();
  });
});

describe("fromMinor", () => {
  it("converts back", () => {
    expect(fromMinor(150_050)).toBe(1500.5);
  });
});

describe("formatMoney", () => {
  it("formats rubles", () => {
    const value = formatMoney(150_050, "RUB").replace(/\s/g, " ");
    expect(value).toContain("1 500,50");
    expect(value).toContain("₽");
  });

  it("formats dollars", () => {
    expect(formatMoney(120_000, "USD")).toContain("$");
  });

  it("formats euros", () => {
    expect(formatMoney(90_000, "EUR")).toContain("€");
  });
});

describe("пределы сумм", () => {
  // toMinor принимает основные единицы (рубли), лимит задан в минорных (копейки).
  const limitMajor = MAX_AMOUNT_MINOR / 100;

  it("принимает сумму на границе", () => {
    expect(toMinor(limitMajor)).toBe(MAX_AMOUNT_MINOR);
    expect(toMinor(String(limitMajor))).toBe(MAX_AMOUNT_MINOR);
  });

  it("отклоняет сумму выше потолка", () => {
    expect(() => toMinor(limitMajor + 1)).toThrow(AMOUNT_TOO_LARGE);
  });

  it("отклоняет огромное число из строки", () => {
    // Именно этот ввод раньше сохранялся в SQLite как REAL.
    expect(() => toMinor("999999999999999999")).toThrow(AMOUNT_TOO_LARGE);
  });

  it("отклоняет бесконечность", () => {
    expect(() => toMinor(Number.POSITIVE_INFINITY)).toThrow();
  });

  it("держит отрицательную границу симметричной", () => {
    expect(toMinor(-limitMajor)).toBe(-MAX_AMOUNT_MINOR);
    expect(() => toMinor(-limitMajor - 1)).toThrow(AMOUNT_TOO_LARGE);
  });

  it("проверяет готовые минорные единицы", () => {
    expect(isValidMinor(MAX_AMOUNT_MINOR)).toBe(true);
    expect(isValidMinor(MAX_AMOUNT_MINOR + 1)).toBe(false);
    expect(isValidMinor(Number.MAX_SAFE_INTEGER)).toBe(false);
    expect(isValidMinor(1500.5)).toBe(false);
  });

  it("произведения с лимитами остаются точными", () => {
    // Ставка × часы и сумма × курс — именно эти произведения считаются в derived.
    expect(Number.isSafeInteger(MAX_AMOUNT_MINOR * MAX_HOURS_PER_ENTRY)).toBe(true);
    expect(Number.isSafeInteger(MAX_AMOUNT_MINOR * MAX_FX_RATE)).toBe(true);
  });
});

describe("копейки в форматировании", () => {
  it("не показывает нули, когда копеек нет", () => {
    expect(formatMoney(17_500_000, "RUB").replace(/\s/g, " ")).toContain("175 000");
    expect(formatMoney(17_500_000, "RUB")).not.toContain(",00");
  });

  it("показывает копейки, когда они есть", () => {
    expect(formatMoney(150_050, "RUB")).toContain(",50");
    expect(formatMoney(1, "RUB")).toContain(",01");
    expect(formatMoney(99, "RUB")).toContain(",99");
  });

  it("ноль без копеек", () => {
    const value = formatMoney(0, "RUB").replace(/\s/g, " ");
    expect(value).toContain("0");
    expect(value).not.toContain(",00");
  });

  it("formatAmount ведёт себя так же", () => {
    expect(formatAmount(17_500_000).replace(/\s/g, " ")).toBe("175 000");
    expect(formatAmount(150_050).replace(/\s/g, " ")).toBe("1 500,50");
  });

  it("отрицательные суммы: знак сохраняется", () => {
    expect(formatMoney(-150_050, "RUB")).toContain("-");
    expect(formatMoney(-150_050, "RUB")).toContain(",50");
  });

  it("английская локаль форматирует с точкой и запятыми-разделителями тысяч", () => {
    expect(formatMoney(150_050, "USD", "en")).toBe("$1,500.50");
    expect(formatAmount(17_500_000, "en")).toBe("175,000");
    expect(formatAmount(150_050, "en")).toBe("1,500.50");
    expect(() => toMinor("999999999999999999", "en")).toThrow(/Amount is too large/i);
  });
});
