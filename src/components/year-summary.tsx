import Link from "next/link";
import { Money } from "@/components/money";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { YearTotals } from "@/lib/derived";
import { monthName } from "@/lib/dates";
import { buildQuery } from "@/lib/url";
import { cn } from "@/lib/utils";

/**
 * Годовая сводка: поступления и налог по месяцам, раздельно по валютам.
 * Валюты не складываются между собой — так же, как в остальном приложении.
 * Горизонтальные CSS-полоски показывают динамику года без внешних библиотек
 * и автоматически скрываются при включении режима скрытия сумм (Shift+M).
 */
export function YearSummary({
  year,
  totals,
  currentMonth,
  currencyFilter,
}: {
  year: number;
  totals: YearTotals[];
  /** Месяц, выбранный в фильтре выше: подсвечиваем его строку. */
  currentMonth?: number;
  currencyFilter?: string;
}) {
  if (totals.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Итоги {year} года</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted">За {year} год поступлений нет.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Итоги {year} года</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {totals.map((row) => {
          const maxMonth = Math.max(...row.months.map((item) => item.receivedMinor), 0);

          return (
            <div key={row.currency}>
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <span className="text-xs font-medium uppercase tracking-wide text-muted">
                  {row.currency}
                </span>
                <span className="text-xs text-muted">
                  пришло{" "}
                  <Money
                    minor={row.receivedMinor}
                    currency={row.currency}
                    className="font-medium text-text"
                  />{" "}
                  · налог{" "}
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
                    <tr className="border-b border-border text-xs text-muted">
                      <th className="whitespace-nowrap py-1.5 pr-2 text-left font-medium sm:w-32 sm:pr-3">
                        Месяц
                      </th>
                      <th className="hidden py-1.5 pr-4 text-left font-medium sm:table-cell">
                        Динамика
                      </th>
                      <th className="whitespace-nowrap py-1.5 text-right font-medium sm:w-36">
                        Пришло
                      </th>
                      <th className="whitespace-nowrap py-1.5 pl-2 text-right font-medium sm:w-28 sm:pl-3">
                        Налог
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

                      return (
                        <tr
                          key={month.month}
                          className={cn(
                            "transition-colors hover:bg-surface-2/50",
                            month.month === currentMonth
                              ? "bg-surface-2/70"
                              : empty
                                ? "text-muted/60"
                                : undefined,
                          )}
                        >
                          <td className="whitespace-nowrap py-1.5 pr-2 sm:pr-3">
                            <Link
                              href={monthHref}
                              className="hover:text-accent"
                              title={`Открыть журнал за ${monthName(month.month).toLowerCase()} ${year}`}
                            >
                              {monthName(month.month)}
                            </Link>
                          </td>
                          <td className="hidden py-1.5 pr-4 sm:table-cell">
                            <div className="money-bar h-2 w-full overflow-hidden rounded-full bg-surface-2 transition-opacity">
                              {barWidth > 0 ? (
                                <div
                                  className="h-full rounded-full bg-accent/70"
                                  style={{ width: `${barWidth}%` }}
                                />
                              ) : null}
                            </div>
                          </td>
                          <td className="whitespace-nowrap py-1.5 text-right">
                            <Money minor={month.receivedMinor} currency={row.currency} />
                          </td>
                          <td className="whitespace-nowrap py-1.5 pl-2 text-right sm:w-28 sm:pl-3">
                            <Money minor={month.taxMinor} currency={row.currency} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-border font-medium">
                      <td className="py-2 pr-2 sm:pr-3">Всего</td>
                      <td className="hidden py-2 pr-4 sm:table-cell" />
                      <td className="whitespace-nowrap py-2 text-right">
                        <Money minor={row.receivedMinor} currency={row.currency} />
                      </td>
                      <td className="whitespace-nowrap py-2 pl-2 text-right sm:pl-3">
                        <Money minor={row.taxMinor} currency={row.currency} />
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          );
        })}

        <p className="text-xs text-muted">
          Налог — оценка по поступившим платежам: 4% с физлиц, 6% с юрлиц. Расходы не вычитаются,
          валюты не конвертируются. Клик по месяцу открывает его журнал.
        </p>
      </CardContent>
    </Card>
  );
}
