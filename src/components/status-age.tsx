import { daysSince, pluralDays } from "@/lib/dates";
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
  const days = daysSince(since);
  const stale = days >= STALE_DAYS;

  return (
    <span
      className={cn(
        "whitespace-nowrap text-[11px]",
        stale ? "text-warning" : "text-muted",
        className,
      )}
      title={`В этом статусе ${days === 0 ? "меньше дня" : pluralDays(days)}`}
    >
      {days === 0 ? "сегодня" : pluralDays(days)}
    </span>
  );
}
