"use client";

import { daysUntil, formatDate, pluralDays } from "@/lib/dates";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

export function DueDate({
  iso,
  mode = "DATE",
  className,
}: {
  iso: string | null;
  mode?: string;
  className?: string;
}) {
  const { locale, dict } = useI18n();

  if (mode === "FLOATING") {
    return (
      <span className={cn("whitespace-nowrap text-xs text-muted", className)}>
        {dict.domain.dueDate.floating}
      </span>
    );
  }
  if (mode !== "DATE" || !iso) return <span className="text-muted">{dict.common.none}</span>;

  const days = daysUntil(iso);
  const tone = days < 0 ? "text-danger" : days <= 3 ? "text-warning" : "text-muted";
  const suffix =
    days < 0
      ? dict.domain.dueDate.overdue(pluralDays(Math.abs(days), locale))
      : days === 0
        ? dict.domain.dueDate.today
        : dict.domain.dueDate.inDays(pluralDays(days, locale));

  return (
    <span className={cn("whitespace-nowrap text-xs", tone, className)}>
      {formatDate(iso, locale)} · {suffix}
    </span>
  );
}
