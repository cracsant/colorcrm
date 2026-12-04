"use client";

import { Button } from "@/components/ui/button";

export default function AppError({ reset }: { reset: () => void }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <h1 className="text-lg font-semibold">Что-то пошло не так</h1>
      <p className="mt-2 max-w-md text-sm text-muted">
        Не удалось загрузить раздел. Попробуйте ещё раз. Если ошибка повторяется — проверьте логи
        контейнера (
        <code className="rounded bg-surface-2 px-1 text-xs">docker compose logs colorcrm</code>).
      </p>
      <Button className="mt-4" onClick={reset}>
        Попробовать снова
      </Button>
    </div>
  );
}
