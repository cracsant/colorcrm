import { describe, expect, it } from "vitest";
import { escapeCsv } from "./csv";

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
