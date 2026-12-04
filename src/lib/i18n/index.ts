import { en } from "./en";
import { ru } from "./ru";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE_NAME,
  parseLocale,
  type Dictionary,
  type Locale,
} from "./types";

export { DEFAULT_LOCALE, LOCALE_COOKIE_NAME, parseLocale, type Dictionary, type Locale };

const DICTIONARIES: Record<Locale, Dictionary> = { ru, en };

export function getDictionary(locale: Locale = DEFAULT_LOCALE): Dictionary {
  return DICTIONARIES[locale] ?? ru;
}

/**
 * Извлекает локаль из заголовка `Cookie` (для `middleware.ts`, Route Handlers и тестов)
 * без зависимости от `next/headers`.
 */
export function getLocaleFromCookieHeader(cookieHeader: string | null | undefined): Locale {
  if (!cookieHeader) return DEFAULT_LOCALE;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const eqIndex = part.indexOf("=");
    if (eqIndex === -1) continue;
    const name = part.slice(0, eqIndex).trim();
    if (name === LOCALE_COOKIE_NAME) {
      const value = part.slice(eqIndex + 1).trim();
      try {
        return parseLocale(decodeURIComponent(value));
      } catch {
        return parseLocale(value);
      }
    }
  }
  return DEFAULT_LOCALE;
}

export function getLocaleFromRequest(request: Request): Locale {
  return getLocaleFromCookieHeader(request.headers.get("cookie"));
}
