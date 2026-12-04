"use client";

import { toast } from "sonner";
import { getDictionary, type Locale } from "@/lib/i18n";

const AUTH_EXPIRED_MESSAGES = new Set([
  getDictionary("ru").errors.sessionExpired,
  getDictionary("en").errors.sessionExpired,
]);

export function isAuthExpiredMessage(error?: string): boolean {
  return error != null && AUTH_EXPIRED_MESSAGES.has(error);
}

export function isAuthExpiredResult(result: {
  ok: false;
  error: string;
  code?: "AUTH_EXPIRED";
}): boolean {
  return result.code === "AUTH_EXPIRED" || isAuthExpiredMessage(result.error);
}

export function redirectToLogin(): void {
  if (typeof window === "undefined") return;
  const target = `${window.location.pathname}${window.location.search}`;
  const loginUrl =
    target && target !== "/" ? `/login?next=${encodeURIComponent(target)}` : "/login";
  window.location.assign(loginUrl);
}

/**
 * Проверяет, не закончилась ли сессия после сбоя Server Action (например,
 * когда middleware вернул 401 JSON вместо RSC-ответа). Если сессия истекла —
 * показывает локализованное сообщение и перенаправляет на /login.
 */
export async function redirectIfUnauthenticated(locale: Locale = "ru"): Promise<boolean> {
  try {
    const res = await fetch("/api/auth/check", { cache: "no-store" });
    if (res.status === 401) {
      toast.error(getDictionary(locale).errors.sessionExpired);
      redirectToLogin();
      return true;
    }
  } catch {
    // Нет связи — оставляем стандартную обработку ошибки.
  }
  return false;
}
