import Link from "next/link";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { defaultDirFor, type SortDir, type SortKey } from "@/lib/sorting";

/**
 * Заголовок таблицы, который сам является ссылкой сортировки.
 *
 * Цикл кликов по одной колонке: предпочтительное направление → обратное → сброс.
 * Для текста это «А→Я» → «Я→А» → как было; для сумм и дат — «больше→меньше» →
 * «меньше→больше» → как было. Сброс нужен, чтобы вернуть исходный порядок
 * (`updatedAt` убыв.), не трогая фильтры.
 */
export function SortableTh({
  sortKey,
  label,
  activeKey,
  activeDir,
  baseHref,
  className,
  align = "left",
}: {
  sortKey: SortKey;
  label: string;
  activeKey: SortKey | null;
  activeDir: SortDir;
  /** Query-строка текущих фильтров без `sort`/`dir`. */
  baseHref: string;
  className?: string;
  align?: "left" | "right";
}) {
  const active = activeKey === sortKey;
  const preferred = defaultDirFor(sortKey);
  const opposite: SortDir = preferred === "asc" ? "desc" : "asc";
  const sep = baseHref.includes("?") ? "&" : "?";

  let href: string;
  let hint: string;

  if (!active) {
    href = `${baseHref}${sep}sort=${sortKey}&dir=${preferred}`;
    hint = `Сортировать по: ${label}`;
  } else if (activeDir === preferred) {
    href = `${baseHref}${sep}sort=${sortKey}&dir=${opposite}`;
    hint = `${label}: изменить направление`;
  } else {
    href = baseHref;
    hint = `Сбросить сортировку: ${label}`;
  }

  const Icon = active ? (activeDir === "asc" ? ArrowUp : ArrowDown) : ChevronsUpDown;

  return (
    <th
      className={cn(
        "border-b border-border bg-surface px-3 py-2 align-middle",
        align === "right" ? "text-right" : "text-left",
        className,
      )}
    >
      <Link
        href={href}
        className={cn(
          "inline-flex items-center gap-1 text-xs font-medium uppercase tracking-wide transition-colors",
          active ? "text-text" : "text-muted hover:text-text",
        )}
        title={hint}
        aria-sort={active ? (activeDir === "asc" ? "ascending" : "descending") : undefined}
      >
        {label}
        <Icon className={cn("h-3 w-3", active ? "opacity-100" : "opacity-40")} />
      </Link>
    </th>
  );
}
