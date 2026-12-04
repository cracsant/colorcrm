"use client";

import { toast } from "sonner";

const AUTH_EXPIRED_ERROR = "Сессия истекла — войдите снова";

export function isAuthExpiredMessage(error?: string): boolean {
  return error === AUTH_EXPIRED_ERROR;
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
 * показывает понятное сообщение и перенаправляет на /login.
 */
export async function redirectIfUnauthenticated(): Promise<boolean> {
  try {
    const res = await fetch("/api/auth/check", { cache: "no-store" });
    if (res.status === 401) {
      toast.error(AUTH_EXPIRED_ERROR);
      redirectToLogin();
      return true;
    }
  } catch {
    // Нет связи — оставляем стандартную обработку ошибки.
  }
  return false;
}
