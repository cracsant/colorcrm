import { describe, expect, it } from "vitest";
import { en } from "./en";
import { getDictionary, getLocaleFromCookieHeader, parseLocale } from "./index";
import { ru } from "./ru";

const ALLOWED_CYRILLIC_PATHS = new Set(["settings.languageRu"]);

function collectLeafEntries(
  obj: unknown,
  prefix = "",
): Array<{ path: string; kind: "string" | "function"; value: unknown }> {
  const entries: Array<{ path: string; kind: "string" | "function"; value: unknown }> = [];
  if (typeof obj === "string") {
    entries.push({ path: prefix, kind: "string", value: obj });
    return entries;
  }
  if (typeof obj === "function") {
    entries.push({ path: prefix, kind: "function", value: obj });
    return entries;
  }
  if (obj && typeof obj === "object" && !Array.isArray(obj)) {
    for (const [key, val] of Object.entries(obj)) {
      const next = prefix ? `${prefix}.${key}` : key;
      entries.push(...collectLeafEntries(val, next));
    }
    return entries;
  }
  throw new Error(`Unexpected leaf at ${prefix}: ${typeof obj}`);
}

describe("i18n dictionaries", () => {
  it("keeps exact key and type parity between ru and en", () => {
    const ruEntries = collectLeafEntries(ru);
    const enEntries = collectLeafEntries(en);

    expect(enEntries.map((item) => [item.path, item.kind])).toEqual(
      ruEntries.map((item) => [item.path, item.kind]),
    );
  });

  it("has non-empty strings and no accidental Cyrillic in en", () => {
    const ruEntries = collectLeafEntries(ru);
    const enEntries = collectLeafEntries(en);

    for (const entry of ruEntries) {
      if (entry.kind === "string") {
        expect((entry.value as string).trim().length, entry.path).toBeGreaterThan(0);
      } else {
        const fn = entry.value as (...args: unknown[]) => string;
        const result = String(fn("X", 2, "Y"));
        expect(result.trim().length, entry.path).toBeGreaterThan(0);
      }
    }

    for (const entry of enEntries) {
      if (entry.kind === "string") {
        const text = entry.value as string;
        expect(text.trim().length, entry.path).toBeGreaterThan(0);
        if (!ALLOWED_CYRILLIC_PATHS.has(entry.path)) {
          expect(text, `Cyrillic leaked into en.${entry.path}`).not.toMatch(/[А-Яа-яЁё]/);
        }
      } else {
        const fn = entry.value as (...args: unknown[]) => string;
        const result = String(fn("X", 2, "Y"));
        expect(result.trim().length, entry.path).toBeGreaterThan(0);
        expect(result, `Cyrillic leaked into en.${entry.path}()`).not.toMatch(/[А-Яа-яЁё]/);
      }
    }
  });

  it("returns matching dictionary via getDictionary", () => {
    expect(getDictionary("ru")).toBe(ru);
    expect(getDictionary("en")).toBe(en);
    expect(getDictionary()).toBe(ru);
  });

  it("avoids nested double quotes when formatting project titles", () => {
    expect(ru.dialogs.closeProject.title("Клип «Ночной трамвай»")).toBe(
      "Закрыть проект «Клип „Ночной трамвай“»?",
    );
    expect(en.dialogs.closeProject.title('Short Film "Mirage"')).toBe(
      "Close “Short Film 'Mirage'”?",
    );
  });
});

describe("locale parsing", () => {
  it("parseLocale falls back to ru", () => {
    expect(parseLocale(undefined)).toBe("ru");
    expect(parseLocale(null)).toBe("ru");
    expect(parseLocale("")).toBe("ru");
    expect(parseLocale("de")).toBe("ru");
    expect(parseLocale("en")).toBe("en");
    expect(parseLocale("EN-US")).toBe("en");
  });

  it("extracts crm_locale from Cookie headers", () => {
    expect(getLocaleFromCookieHeader(undefined)).toBe("ru");
    expect(getLocaleFromCookieHeader("foo=1; crm_locale=en; bar=2")).toBe("en");
    expect(getLocaleFromCookieHeader("crm_locale=en-GB")).toBe("en");
    expect(getLocaleFromCookieHeader("crm_locale=ru")).toBe("ru");
    expect(getLocaleFromCookieHeader("crm_hide_money=1")).toBe("ru");
  });
});
