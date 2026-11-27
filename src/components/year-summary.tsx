import { Money } from "@/components/money";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { YearTotals } from "@/lib/derived";
import { monthName } from "@/lib/dates";

/**
 * Годовая сводка: поступления и налог по месяцам, раздельно по валютам.
 * Валюты не складываются между собой — так же, как в остальном приложении.
 */
export function YearSummary({
  year,
  totals,
  currentMonth,
}: {
  year: number;
  totals: YearTotals[];
  /** Месяц, выбранный в фильтре выше: подсвечиваем его строку. */
  currentMonth?: number;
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
        {totals.map((row) => (
          <div key={row.currency}>
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <span className="text-xs font-medium uppercase tracking-wide text-muted">
                {row.currency}
              </span>
              <span className="text-xs text-muted">
                пришло <Money minor={row.receivedMinor} currency={row.currency} /> · налог{" "}
                <Money minor={row.taxMinor} currency={row.currency} />
              </span>
            </div>

            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted">
                  <th className="py-1 pr-3 text-left font-medium">Месяц</th>
                  <th className="py-1 text-right font-medium">Пришло</th>
                  <th className="w-28 py-1 pl-3 text-right font-medium">Налог</th>
                </tr>
              </thead>
              <tbody>
                {row.months.map((month) => {
                  const empty = month.receivedMinor === 0;
                  return (
                    <tr
                      key={month.month}
                      className={
                        month.month === currentMonth
                          ? "bg-surface-2/70"
                          : empty
                            ? "text-muted/60"
                            : undefined
                      }
                    >
                      <td className="py-1 pr-3">{monthName(month.month)}</td>
                      <td className="py-1 text-right">
                        <Money minor={month.receivedMinor} currency={row.currency} />
                      </td>
                      <td className="w-28 py-1 pl-3 text-right">
                        <Money minor={month.taxMinor} currency={row.currency} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-border font-medium">
                  <td className="py-1.5 pr-3">Всего</td>
                  <td className="py-1.5 text-right">
                    <Money minor={row.receivedMinor} currency={row.currency} />
                  </td>
                  <td className="py-1.5 pl-3 text-right">
                    <Money minor={row.taxMinor} currency={row.currency} />
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        ))}

        <p className="text-xs text-muted">
          Налог — оценка по поступившим платежам: 4% с физлиц, 6% с юрлиц. Расходы не вычитаются,
          валюты не конвертируются.
        </p>
      </CardContent>
    </Card>
  );
}
