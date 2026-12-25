import { Money } from "@/components/money";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Dictionary } from "@/lib/i18n/types";
import { cn } from "@/lib/utils";

export function FinanceSummaryStrip({
  currencies,
  received,
  tax,
  debts,
  dict,
}: {
  currencies: string[];
  received: Record<string, number>;
  tax: Record<string, number>;
  debts: Record<string, { total: number; overdue: number }>;
  dict: Dictionary;
}) {
  const t = dict.finance;

  return (
    <>
      {currencies.length === 1 ? (
        (() => {
          const item = currencies[0];
          const rec = received[item] ?? 0;
          const expected = (debts[item]?.total ?? 0) - (debts[item]?.overdue ?? 0);
          const ov = debts[item]?.overdue ?? 0;
          return (
            <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
              <div className="grid grid-cols-2 divide-y divide-border/70 max-lg:[&>*:nth-child(odd)]:border-r max-lg:[&>*:nth-child(odd)]:border-border/70 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
                <div className="min-w-0 px-4 py-3.5">
                  <p className="text-xs text-muted">{t.receivedLabel}</p>
                  <Money
                    minor={rec}
                    currency={item}
                    className={cn(
                      "mt-1 block text-xl font-semibold tracking-tight",
                      rec > 0 ? "text-success" : "text-muted",
                    )}
                  />
                </div>
                <div className="min-w-0 px-4 py-3.5">
                  <p className="text-xs text-muted">{t.taxNpdLabel}</p>
                  <Money
                    minor={tax[item] ?? 0}
                    currency={item}
                    className="mt-1 block text-xl font-semibold tracking-tight text-text"
                  />
                </div>
                <div className="min-w-0 px-4 py-3.5">
                  <p className="text-xs text-muted">{t.expectedDebtLabel}</p>
                  <Money
                    minor={expected}
                    currency={item}
                    className={cn(
                      "mt-1 block text-xl font-semibold tracking-tight",
                      expected > 0 ? "text-text" : "text-muted",
                    )}
                  />
                </div>
                <div className="min-w-0 px-4 py-3.5">
                  <p className="text-xs text-muted">{t.overdueLabel}</p>
                  <Money
                    minor={ov}
                    currency={item}
                    className={cn(
                      "mt-1 block text-xl font-semibold tracking-tight",
                      ov > 0 ? "text-danger" : "text-muted",
                    )}
                  />
                </div>
              </div>
            </div>
          );
        })()
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {currencies.map((item) => {
            const rec = received[item] ?? 0;
            return (
              <Card key={item}>
                <CardHeader className="pt-3 pb-2">
                  <CardTitle className="text-xs tracking-wide text-muted uppercase">
                    {item}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 pt-2">
                  <div>
                    <p className="text-xs text-muted">{t.receivedLabel}</p>
                    <Money
                      minor={rec}
                      currency={item}
                      className={cn(
                        "mt-0.5 block text-xl font-semibold",
                        rec > 0 ? "text-success" : "text-muted",
                      )}
                    />
                  </div>
                  <div className="space-y-1.5 border-t border-border pt-2.5 text-sm">
                    <div className="flex items-baseline justify-between">
                      <span className="text-muted">{t.taxNpdLabel}</span>
                      <Money minor={tax[item] ?? 0} currency={item} className="font-medium" />
                    </div>
                    <div className="flex items-baseline justify-between">
                      <span className="text-muted">{t.expectedDebtLabel}</span>
                      <Money
                        minor={(debts[item]?.total ?? 0) - (debts[item]?.overdue ?? 0)}
                        currency={item}
                      />
                    </div>
                    <div className="flex items-baseline justify-between">
                      <span className="text-muted">{t.overdueLabel}</span>
                      <Money
                        minor={debts[item]?.overdue ?? 0}
                        currency={item}
                        className={cn(
                          "font-medium",
                          (debts[item]?.overdue ?? 0) > 0 ? "text-danger" : "text-muted",
                        )}
                      />
                    </div>
                    {(debts[item]?.total ?? 0) > 0 ? (
                      <div className="flex items-baseline justify-between border-t border-border/60 pt-1.5">
                        <span className="text-muted">{t.totalDebtRow}</span>
                        <Money
                          minor={debts[item]?.total ?? 0}
                          currency={item}
                          className="font-medium"
                        />
                      </div>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <p className="text-xs text-muted">{t.monthSummaryFootnote}</p>
    </>
  );
}
