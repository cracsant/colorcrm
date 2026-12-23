"use client";

import Link from "next/link";
import { Money } from "@/components/money";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { YearTotals } from "@/lib/derived";
import { monthName } from "@/lib/dates";
import { useI18n } from "@/lib/i18n/client";
import { buildQuery } from "@/lib/url";
import { cn } from "@/lib/utils";

export function YearSummary({
  year,
  totals,
  currentMonth,
  currencyFilter,
  headerAction,
}: {
  year: number;
  totals: YearTotals[];
  currentMonth?: number;
  currencyFilter?: string;
  headerAction?: React.ReactNode;
}) {
  const { locale, dict } = useI18n();
  const f = dict.finance;

  if (totals.length === 0) {
    return (
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>{f.yearSummaryHeading(year)}</CardTitle>
          {headerAction}
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted">{f.yearNoIncome(year)}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle>{f.yearSummaryHeading(year)}</CardTitle>
        {headerAction}
      </CardHeader>
      <CardContent className="space-y-6">
        {totals.map((row) => {
          const maxMonth = Math.max(...row.months.map((item) => item.receivedMinor), 0);

          return (
            <div key={row.currency}>
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                  {row.currency}
                </span>
                <span className="text-xs text-muted">
                  {f.yearReceivedInline}{" "}
                  <Money
                    minor={row.receivedMinor}
                    currency={row.currency}
                    className="font-medium text-text"
                  />{" "}
                  · {f.yearTaxInline}{" "}
                  <Money
                    minor={row.taxMinor}
                    currency={row.currency}
                    className="font-medium text-text"
                  />
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted">
                      <th className="whitespace-nowrap py-2 pr-2 text-left font-medium sm:w-36 sm:pr-3">
                        {f.colMonth}
                      </th>
                      <th className="hidden py-2 pr-4 text-left font-medium sm:table-cell">
                        {f.colTrend}
                      </th>
                      <th className="whitespace-nowrap py-2 text-right font-medium sm:w-36">
                        {f.receivedLabel}
                      </th>
                      <th className="whitespace-nowrap py-2 pl-2 text-right font-medium sm:w-28 sm:pl-3">
                        {f.yearTax}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {row.months.map((month) => {
                      const empty = month.receivedMinor === 0;
                      const barWidth =
                        maxMonth > 0 && month.receivedMinor > 0
                          ? Math.max(3, Math.round((month.receivedMinor / maxMonth) * 100))
                          : 0;
                      const monthIso = `${year}-${String(month.month).padStart(2, "0")}`;
                      const monthHref = `/finance${buildQuery({
                        month: monthIso,
                        currency: currencyFilter,
                      })}`;
                      const label = monthName(month.month, locale);

                      return (
                        <tr
                          key={month.month}
                          className={cn(
                            "rounded-md transition-colors hover:bg-surface-2/55",
                            month.month === currentMonth
                              ? "bg-surface-2/80"
                              : empty
                                ? "text-muted/60"
                                : undefined,
                          )}
                        >
                          <td className="whitespace-nowrap py-2 pr-2 sm:pr-3">
                            <Link
                              href={monthHref}
                              className="transition-colors hover:text-accent"
                              title={f.openMonthLogHint(
                                locale === "ru" ? label.toLowerCase() : label,
                                year,
                              )}
                            >
                              {label}
                            </Link>
                          </td>
                          <td className="hidden py-2 pr-4 sm:table-cell">
                            <div className="money-bar h-2 w-full overflow-hidden rounded-full bg-surface-2 transition-opacity">
                              {barWidth > 0 ? (
                                <div
                                  className="h-full rounded-full bg-accent/80"
                                  style={{ width: `${barWidth}%` }}
                                />
                              ) : null}
                            </div>
                          </td>
                          <td className="whitespace-nowrap py-2 text-right">
                            <Money minor={month.receivedMinor} currency={row.currency} />
                          </td>
                          <td className="whitespace-nowrap py-2 pl-2 text-right sm:w-28 sm:pl-3">
                            <Money minor={month.taxMinor} currency={row.currency} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-border font-medium">
                      <td className="py-2.5 pr-2 sm:pr-3">{f.colTotal}</td>
                      <td className="hidden py-2.5 pr-4 sm:table-cell" />
                      <td className="whitespace-nowrap py-2.5 text-right">
                        <Money minor={row.receivedMinor} currency={row.currency} />
                      </td>
                      <td className="whitespace-nowrap py-2.5 pl-2 text-right sm:pl-3">
                        <Money minor={row.taxMinor} currency={row.currency} />
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          );
        })}

        <p className="text-xs text-muted">{f.yearFootnote}</p>
      </CardContent>
    </Card>
  );
}
