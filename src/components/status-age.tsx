"use client";

import { daysSince, pluralDays } from "@/lib/dates";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/** После двух недель в одном статусе проект считается застрявшим. */
const STALE_DAYS = 14;

export function StatusAge({
  since,
  className,
}: {
  /** `status_changed_at` в Unix ms. */
  since: number;
  className?: string;
}) {
  const { locale, dict } = useI18n();
  const days = daysSince(since);
  const stale = days >= STALE_DAYS;
  const ageText = days === 0 ? dict.domain.statusAge.lessThanDay : pluralDays(days, locale);

  return (
    <span
      className={cn(
        "whitespace-nowrap text-[11px]",
        stale ? "text-warning" : "text-muted",
        className,
      )}
      title={dict.domain.statusAge.tooltip(ageText)}
    >
      {days === 0 ? dict.domain.statusAge.today : pluralDays(days, locale)}
    </span>
  );
}
