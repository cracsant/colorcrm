import { NextResponse } from "next/server";
import { sqlite } from "@/lib/db";

/**
 * Аккуратное завершение работы по просьбе лаунчера.
 *
 * Лаунчер закрывает процесс через `taskkill /F`, и SQLite не успевает перенести
 * данные из WAL в основной файл: после работы `crm.db` может быть почти пустым,
 * а вся история — в `crm.db-wal`. При переносе папки это теряет данные.
 * Поэтому перед остановкой лаунчер зовёт этот эндпоинт: он делает checkpoint
 * и отвечает, после чего процесс можно гасить.
 *
 * Процесс отсюда не завершается: остановкой управляет лаунчер, а закрытое
 * соединение оставило бы приложение нерабочим, если остановка не удалась.
 *
 * Токен обязателен: сервер слушает 127.0.0.1, но запрос может прийти и из
 * браузера на другом сайте. Без токена любой сайт мог бы дёргать этот адрес.
 */
export async function POST(request: Request) {
  const expected = process.env.CRM_SHUTDOWN_TOKEN;
  const provided = request.headers.get("x-crm-token");

  if (!expected || provided !== expected) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  try {
    sqlite.pragma("wal_checkpoint(TRUNCATE)");
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[ColorCRM] Checkpoint перед выходом не удался:", error);
    return NextResponse.json({ ok: false, error: "checkpoint failed" }, { status: 500 });
  }
}
