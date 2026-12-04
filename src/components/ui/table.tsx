import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Таблица со закреплённой шапкой.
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
        "rounded-xl border border-border bg-surface shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]",
        constrainHeight ? "max-h-[calc(100dvh-16rem)] overflow-auto" : "overflow-x-auto",
      )}
    >
      <table className={cn("w-full border-collapse text-sm", className)}>{children}</table>
    </div>
  );
}

export function Thead({ children }: { children: React.ReactNode }) {
  return (
    <thead className="sticky top-0 z-10 bg-surface shadow-[0_1px_0_0_var(--color-border),0_8px_16px_-8px_rgb(0_0_0/0.65)]">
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
        "whitespace-nowrap border-b border-border bg-surface px-3.5 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted",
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
    <td
      className={cn("border-b border-border/60 px-3.5 py-2.5 align-middle", className)}
      {...props}
    >
      {children}
    </td>
  );
}

export function Tr({ className, children, ...props }: React.HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr
      className={cn(
        "group transition-colors hover:bg-surface-2/55 last:[&>td]:border-b-0",
        className,
      )}
      {...props}
    >
      {children}
    </tr>
  );
}
