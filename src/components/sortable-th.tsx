"use client";

import Link from "next/link";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { defaultDirFor, type SortDir, type SortKey } from "@/lib/sorting";
import { cn } from "@/lib/utils";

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
  baseHref: string;
  className?: string;
  align?: "left" | "right";
}) {
  const { dict } = useI18n();
  const active = activeKey === sortKey;
  const preferred = defaultDirFor(sortKey);
  const opposite: SortDir = preferred === "asc" ? "desc" : "asc";
  const sep = baseHref.includes("?") ? "&" : "?";

  let href: string;
  let hint: string;

  if (!active) {
    href = `${baseHref}${sep}sort=${sortKey}&dir=${preferred}`;
    hint = dict.projects.sortByHint(label);
  } else if (activeDir === preferred) {
    href = `${baseHref}${sep}sort=${sortKey}&dir=${opposite}`;
    hint = dict.projects.sortFlipHint(label);
  } else {
    href = baseHref;
    hint = dict.projects.sortResetHint(label);
  }

  const Icon = active ? (activeDir === "asc" ? ArrowUp : ArrowDown) : ChevronsUpDown;

  return (
    <th
      aria-sort={active ? (activeDir === "asc" ? "ascending" : "descending") : undefined}
      className={cn(
        "border-b border-border bg-surface px-3.5 py-2.5 align-middle",
        align === "right" ? "text-right" : "text-left",
        className,
      )}
    >
      <Link
        href={href}
        className={cn(
          "inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider transition-colors",
          active ? "text-text" : "text-muted hover:text-text",
        )}
        title={hint}
      >
        {label}
        <Icon className={cn("h-3 w-3", active ? "opacity-100 text-accent" : "opacity-40")} />
      </Link>
    </th>
  );
}
