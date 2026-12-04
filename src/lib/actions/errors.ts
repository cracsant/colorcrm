import { getDictionary, type Locale } from "@/lib/i18n";
import type { ActionResult } from "./types";

/**
 * Единая обработка ошибок Server Actions: логирует детали на сервере и
 * возвращает безопасное сообщение для UI, не выбрасывая исключения наружу.
 */
export function handleActionError(
  err: unknown,
  fallback?: string,
  locale: Locale = "ru",
): ActionResult<never> {
  const { errors } = getDictionary(locale);
  console.error("[ColorCRM] Action error:", err);
  const message = err instanceof Error ? err.message : String(err);
  if (message.includes("FOREIGN KEY constraint failed")) {
    return { ok: false, error: errors.foreignKeyMissing };
  }
  return { ok: false, error: fallback ?? errors.operationFailed };
}
