import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { AutoSubmitForm } from "@/components/auto-submit-form";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { currentMonthIso, formatMonthLabel, shiftMonthIso } from "@/lib/dates";
import { buildQuery } from "@/lib/url";
import { cn } from "@/lib/utils";

/**
 * Переключатель месяца в один клик (← месяц →) плюс быстрый возврат к текущему.
 * Сохраняет остальные параметры URL (валюта, фильтр проекта и т.п.).
 */
export function MonthSwitcher({
  month,
  basePath,
  extraParams = {},
}: {
  month: string;
  basePath: string;
  extraParams?: Record<string, string | undefined>;
}) {
  const current = currentMonthIso();
  const prev = shiftMonthIso(month, -1);
  const next = shiftMonthIso(month, 1);
  const isCurrent = month === current;

  const prevHref = `${basePath}${buildQuery({ ...extraParams, month: prev })}`;
  const nextHref = `${basePath}${buildQuery({ ...extraParams, month: next })}`;
  const currentHref = `${basePath}${buildQuery({ ...extraParams, month: undefined })}`;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Link
        href={prevHref}
        aria-label={`Предыдущий месяц: ${formatMonthLabel(prev)}`}
        title={formatMonthLabel(prev)}
        className={cn(buttonVariants({ variant: "secondary", size: "icon" }), "h-9 w-8")}
      >
        <ChevronLeft className="h-4 w-4" />
      </Link>

      <AutoSubmitForm
        key={`${month}:${JSON.stringify(extraParams)}`}
        action={basePath}
        className="flex items-center"
      >
        {Object.entries(extraParams).map(([key, value]) =>
          value ? <input key={key} type="hidden" name={key} value={value} /> : null,
        )}
        <Input
          type="month"
          name="month"
          defaultValue={month}
          aria-label="Выбрать месяц"
          className="w-40"
        />
      </AutoSubmitForm>

      <Link
        href={nextHref}
        aria-label={`Следующий месяц: ${formatMonthLabel(next)}`}
        title={formatMonthLabel(next)}
        className={cn(buttonVariants({ variant: "secondary", size: "icon" }), "h-9 w-8")}
      >
        <ChevronRight className="h-4 w-4" />
      </Link>

      {!isCurrent ? (
        <Link
          href={currentHref}
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "text-xs")}
        >
          Текущий
        </Link>
      ) : null}
    </div>
  );
}
