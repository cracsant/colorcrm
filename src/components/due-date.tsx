import { daysUntil, formatDate, pluralDays } from "@/lib/dates";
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
  if (mode === "FLOATING") {
    return <span className={cn("whitespace-nowrap text-xs text-muted", className)}>плавающий</span>;
  }
  if (mode !== "DATE" || !iso) return <span className="text-muted">—</span>;

  const days = daysUntil(iso);
  const tone = days < 0 ? "text-danger" : days <= 3 ? "text-warning" : "text-muted";
  const suffix =
    days < 0
      ? `просрочен на ${pluralDays(Math.abs(days))}`
      : days === 0
        ? "сегодня"
        : `через ${pluralDays(days)}`;

  return (
    <span className={cn("whitespace-nowrap text-xs", tone, className)}>
      {formatDate(iso)} · {suffix}
    </span>
  );
}
