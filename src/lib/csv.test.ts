import { describe, expect, it } from "vitest";
import { csvDelimiter, escapeCsv, formatCsvAmount } from "./csv";

describe("escapeCsv", () => {
  it("wraps plain text and empty strings in double quotes", () => {
    expect(escapeCsv("")).toBe('""');
    expect(escapeCsv("Оплата")).toBe('"Оплата"');
    expect(escapeCsv("1500.50")).toBe('"1500.50"');
  });

  it("doubles internal double quotes", () => {
    expect(escapeCsv('Проект "Весна"')).toBe('"Проект ""Весна"""');
  });

  it("preserves semicolons and commas inside quoted value", () => {
    expect(escapeCsv("a;b,c")).toBe('"a;b,c"');
  });

  it("neutralizes formula injection prefixes with leading apostrophe", () => {
    expect(escapeCsv("=SUM(A1:A2)")).toBe('"\'=SUM(A1:A2)"');
    expect(escapeCsv("+1+2")).toBe('"\'+1+2"');
    expect(escapeCsv("-100")).toBe('"\'-100"');
    expect(escapeCsv("@SUM(1,2)")).toBe('"\'@SUM(1,2)"');
    expect(escapeCsv("\tfoo")).toBe('"\'\tfoo"');
    expect(escapeCsv("\rfoo")).toBe('"\'\rfoo"');
  });

  it("combines formula prefix neutralization with quote escaping", () => {
    expect(escapeCsv('=A1&"test"')).toBe('"\'=A1&""test"""');
  });
});

describe("formatCsvAmount", () => {
  it("formats integer and decimal minor amounts without spaces", () => {
    expect(formatCsvAmount(150_000)).toBe("1500");
    expect(formatCsvAmount(150_050)).toBe("1500,50");
    expect(formatCsvAmount(5)).toBe("0,05");
    expect(formatCsvAmount(-10_025)).toBe("-100,25");
  });

  it("uses dot decimals and comma delimiter for English locale", () => {
    expect(csvDelimiter("ru")).toBe(";");
    expect(csvDelimiter("en")).toBe(",");
    expect(formatCsvAmount(150_050, "en")).toBe("1500.50");
    expect(formatCsvAmount(5, "en")).toBe("0.05");
    expect(formatCsvAmount(-10_025, "en")).toBe("-100.25");
  });
});
