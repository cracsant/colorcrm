import { cn } from "@/lib/utils";

/**
 * Скелетон загрузки: серые блоки на месте будущего контента.
 *
 * Нужен, потому что при старте приложение применяет миграции и на секунду
 * показывает пустоту — непонятно, думает оно или сломалось. Скелетон отвечает
 * на этот вопрос без спиннера.
 *
 * `animate-pulse` отключается системной настройкой `prefers-reduced-motion`
 * (см. globals.css).
 */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-surface-2", className)} />;
}

/** Скелетон шапки страницы: заголовок, описание, кнопка справа. */
export function PageHeaderSkeleton() {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="space-y-2">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-4 w-56" />
      </div>
      <Skeleton className="h-9 w-28" />
    </div>
  );
}

/** Скелетон таблицы: шапка и несколько строк. */
export function TableSkeleton({ rows = 6, columns = 6 }: { rows?: number; columns?: number }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface">
      <div className="flex gap-4 border-b border-border bg-surface px-3 py-2.5">
        {Array.from({ length: columns }).map((_, index) => (
          <Skeleton key={index} className="h-3 flex-1" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div key={rowIndex} className="flex gap-4 border-b border-border px-3 py-3 last:border-0">
          {Array.from({ length: columns }).map((_, colIndex) => (
            <Skeleton key={colIndex} className="h-4 flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Скелетон канбана: несколько колонок с карточками. */
export function KanbanSkeleton({ columns = 4 }: { columns?: number }) {
  return (
    <div className="flex gap-3 overflow-hidden pb-2">
      {Array.from({ length: columns }).map((_, index) => (
        <div
          key={index}
          className="min-w-[215px] flex-1 rounded-xl border border-border bg-surface"
        >
          <div className="border-b border-border px-3 py-2">
            <Skeleton className="h-3 w-24" />
          </div>
          <div className="space-y-2 p-2">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Скелетон карточек-сводок: например, блоки валют в финансах. */
export function CardsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-3 md:grid-cols-3">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="rounded-xl border border-border bg-surface p-5">
          <Skeleton className="mb-3 h-4 w-16" />
          <div className="space-y-2">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}
