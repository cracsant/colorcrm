import { describe, expect, it } from "vitest";
import { formatMoney, fromMinor, toMinor } from "./money";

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
