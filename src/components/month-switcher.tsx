"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { currentMonthIso, formatMonthLabel, MONTH_NAMES, shiftMonthIso } from "@/lib/dates";
import { buildQuery } from "@/lib/url";
import { cn } from "@/lib/utils";

/**
 * Переключатель месяца в один клик (← месяц →) и два селекта (месяц + год)
 * вместо `<input type="month">`, который не работает в Safari и desktop Firefox.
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
  const router = useRouter();
  const current = currentMonthIso();
  const prev = shiftMonthIso(month, -1);
  const next = shiftMonthIso(month, 1);
  const isCurrent = month === current;

  const [yearStr, monthStr] = month.split("-");
  const selectedYear = Number(yearStr) || Number(current.slice(0, 4));
  const selectedMonth = Number(monthStr) || Number(current.slice(5, 7));
  const currentYear = Number(current.slice(0, 4));
  const minYear = Math.min(2024, selectedYear - 1);
  const maxYear = Math.max(currentYear + 1, selectedYear + 1);
  const years = Array.from({ length: maxYear - minYear + 1 }, (_, i) => minYear + i);

  const prevHref = `${basePath}${buildQuery({ ...extraParams, month: prev })}`;
  const nextHref = `${basePath}${buildQuery({ ...extraParams, month: next })}`;
  const currentHref = `${basePath}${buildQuery({ ...extraParams, month: undefined })}`;

  function navigateTo(nextYear: number, nextMonth: number) {
    const iso = `${nextYear}-${String(nextMonth).padStart(2, "0")}`;
    router.push(`${basePath}${buildQuery({ ...extraParams, month: iso })}`);
  }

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

      <Select
        aria-label="Выбрать месяц"
        value={String(selectedMonth)}
        onChange={(event) => navigateTo(selectedYear, Number(event.target.value))}
        className="w-32"
      >
        {MONTH_NAMES.map((name, index) => (
          <option key={name} value={index + 1}>
            {name}
          </option>
        ))}
      </Select>

      <Select
        aria-label="Выбрать год"
        value={String(selectedYear)}
        onChange={(event) => navigateTo(Number(event.target.value), selectedMonth)}
        className="w-24 tabular"
      >
        {years.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </Select>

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
