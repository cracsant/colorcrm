import type { ActionResult } from "./types";

/**
 * Единая обработка ошибок Server Actions: логирует детали на сервере и
 * возвращает безопасное сообщение для UI, не выбрасывая исключения наружу.
 */
export function handleActionError(
  err: unknown,
  fallback = "Не удалось выполнить операцию",
): ActionResult<never> {
  console.error("[ColorCRM] Action error:", err);
  const message = err instanceof Error ? err.message : String(err);
  if (message.includes("FOREIGN KEY constraint failed")) {
    return { ok: false, error: "Связанная запись не найдена" };
  }
  return { ok: false, error: fallback };
}
