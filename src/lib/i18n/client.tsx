"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  DEFAULT_LOCALE,
  getDictionary,
  LOCALE_COOKIE_NAME,
  parseLocale,
  type Dictionary,
  type Locale,
} from "./index";
import { todayISO } from "@/lib/dates";

type I18nContextValue = {
  locale: Locale;
  dict: Dictionary;
  todayIso: string;
  setLocale: (next: Locale) => void;
  pendingLocale: Locale | null;
};

const I18nContext = React.createContext<I18nContextValue>({
  locale: DEFAULT_LOCALE,
  dict: getDictionary(DEFAULT_LOCALE),
  todayIso: "",
  setLocale: () => {},
  pendingLocale: null,
});

export function LocaleProvider({
  locale: serverLocale,
  todayIso: serverTodayIso,
  children,
}: {
  locale: Locale;
  todayIso: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [requestedLocale, setRequestedLocale] = React.useState<Locale | null>(null);
  const [, startTransition] = React.useTransition();
  const pendingLocale =
    requestedLocale !== null && requestedLocale !== serverLocale ? requestedLocale : null;

  React.useEffect(() => {
    document.documentElement.lang = serverLocale;
  }, [serverLocale]);

  const setLocale = React.useCallback(
    (next: Locale) => {
      const normalized = parseLocale(next);
      if (normalized === serverLocale) return;
      const secure = window.location.protocol === "https:" ? "; Secure" : "";
      document.cookie = `${LOCALE_COOKIE_NAME}=${normalized}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
      setRequestedLocale(normalized);
      // Обновляем Server Components в transition — серверные и клиентские подписи
      // переключатся в одном кадре без смешанного RU/EN состояния.
      startTransition(() => {
        router.refresh();
      });
    },
    [router, serverLocale],
  );

  const value = React.useMemo<I18nContextValue>(
    () => ({
      locale: serverLocale,
      dict: getDictionary(serverLocale),
      todayIso: serverTodayIso,
      setLocale,
      pendingLocale,
    }),
    [serverLocale, serverTodayIso, setLocale, pendingLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useLocale(): Locale {
  return React.useContext(I18nContext).locale;
}

export function useTodayIso(): string {
  return React.useContext(I18nContext).todayIso || todayISO();
}

export function useI18n(): I18nContextValue {
  return React.useContext(I18nContext);
}
