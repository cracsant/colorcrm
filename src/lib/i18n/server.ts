import { cookies } from "next/headers";
import {
  getDictionary,
  LOCALE_COOKIE_NAME,
  parseLocale,
  type Dictionary,
  type Locale,
} from "./index";

export async function getServerLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  return parseLocale(cookieStore.get(LOCALE_COOKIE_NAME)?.value);
}

export async function getServerDictionary(): Promise<{ locale: Locale; dict: Dictionary }> {
  const locale = await getServerLocale();
  return { locale, dict: getDictionary(locale) };
}
