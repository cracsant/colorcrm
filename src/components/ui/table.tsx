import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Таблица со закреплённой шапкой.
 *
 * `max-h` и `overflow-auto` нужны, чтобы `thead` мог быть `sticky`: без
 * собственного скролл-контейнера шапка уезжает вместе со страницей. Пока строк
 * мало, контейнер не скроллится и тень не видна — она появляется, когда список
 * действительно уходит под шапку.
 *
 * Фон у `thead` обязателен: иначе строки просвечивают сквозь закреплённую шапку.
 */
export function Table({
  constrainHeight = true,
  className,
  children,
}: {
  constrainHeight?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border border-border",
        constrainHeight ? "max-h-[calc(100vh-16rem)] overflow-auto" : "overflow-x-auto",
      )}
    >
      <table className={cn("w-full border-collapse text-sm", className)}>{children}</table>
    </div>
  );
}

export function Thead({ children }: { children: React.ReactNode }) {
  return (
    <thead className="sticky top-0 z-10 bg-surface shadow-[0_1px_0_0_var(--color-border),0_6px_12px_-6px_rgb(0_0_0/0.55)]">
      {children}
    </thead>
  );
}

export function Th({
  className,
  children,
  ...props
}: React.ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      className={cn(
        "whitespace-nowrap border-b border-border bg-surface px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-muted",
        className,
      )}
      {...props}
    >
      {children}
    </th>
  );
}

export function Td({
  className,
  children,
  ...props
}: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td className={cn("border-b border-border px-3 py-2 align-middle", className)} {...props}>
      {children}
    </td>
  );
}

export function Tr({ className, children, ...props }: React.HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr className={cn("group transition-colors hover:bg-surface-2/60", className)} {...props}>
      {children}
    </tr>
  );
}
