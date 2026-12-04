import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDictionary, type Locale } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n/server";
import { getAuthConfig, SESSION_COOKIE_NAME, verifySessionToken } from "./auth";
import type { ActionResult } from "./actions/types";

type ServerAuthStatus = "disabled" | "misconfigured" | "authenticated" | "unauthenticated";

const globalForAuthLog = globalThis as unknown as {
  __crmMisconfiguredLogged?: boolean;
};

export function logMisconfiguredAuthOnce(): void {
  if (globalForAuthLog.__crmMisconfiguredLogged) return;
  globalForAuthLog.__crmMisconfiguredLogged = true;
  console.error(
    "[ColorCRM] ОШИБКА КОНФИГУРАЦИИ: CRM_REQUIRE_AUTH=true, но переменная CRM_PASSWORD не задана. " +
      "Доступ ко всем маршрутам заблокирован. Задайте CRM_PASSWORD в docker-compose.yml и перезапустите контейнер.",
  );
}

/**
 * Проверяет состояние авторизации в текущем серверном запросе (Server Component /
 * Server Action / Route Handler). Используется как второй рубеж защиты в дополнение к middleware.
 */
export async function getServerAuthStatus(): Promise<ServerAuthStatus> {
  const config = getAuthConfig();
  if (config.mode === "disabled") return "disabled";
  if (config.mode === "misconfigured") {
    logMisconfiguredAuthOnce();
    return "misconfigured";
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token, config) ? "authenticated" : "unauthenticated";
}

/**
 * Защита для `(app)/layout.tsx`. Возвращает `true`, если авторизация активна
 * (чтобы показать кнопку «Выйти»), и `false`, если режим без входа (dev).
 */
export async function requirePageAuth(): Promise<boolean> {
  const status = await getServerAuthStatus();
  if (status === "disabled") return false;
  if (status === "authenticated") return true;
  if (status === "misconfigured") {
    throw new Error(
      "ColorCRM не настроен: включена обязательная авторизация (CRM_REQUIRE_AUTH=true), но не задан CRM_PASSWORD.",
    );
  }
  redirect("/login");
}

/** Защита для Server Actions: возвращает ошибку или `null`, если доступ разрешён. */
export async function assertActionAuth(locale?: Locale): Promise<ActionResult<never> | null> {
  const status = await getServerAuthStatus();
  if (status === "disabled" || status === "authenticated") return null;
  const resolvedLocale = locale ?? (await getServerLocale());
  const { errors } = getDictionary(resolvedLocale);
  if (status === "misconfigured") {
    return { ok: false, error: errors.serverMisconfigured };
  }
  return { ok: false, code: "AUTH_EXPIRED", error: errors.sessionExpired };
}
