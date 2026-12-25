import Link from "next/link";
import { BarChart3, Download, Wallet } from "lucide-react";
import { AutoSubmitForm } from "@/components/auto-submit-form";
import { EmptyState } from "@/components/empty-state";
import { PaymentDialog } from "@/components/forms/payment-dialog";
import { MonthSwitcher } from "@/components/month-switcher";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { YearSummary } from "@/components/year-summary";
import {
  currentMonthIso,
  formatMonthLabel,
  parseMonthIso,
  parseYearParam,
  todayISO,
} from "@/lib/dates";
import { getServerDictionary } from "@/lib/i18n/server";
import { CURRENCIES, isCurrency } from "@/lib/money";
import { getFinance, getPaymentYears, getYearTotals } from "@/lib/queries/finance";
import { getProjectOptions } from "@/lib/queries/projects";
import { buildQuery } from "@/lib/url";
import { cn } from "@/lib/utils";
import { FinanceDebtorsSection } from "./_components/finance-debtors-section";
import { FinanceJournalSection } from "./_components/finance-journal-section";
import { FinanceSummaryStrip } from "./_components/finance-summary-strip";

export default async function FinancePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale, dict } = await getServerDictionary();
  const t = dict.finance;

  const params = await searchParams;
  const tab = params.tab === "year" ? "year" : "overview";
  const rawMonth = typeof params.month === "string" ? params.month : "";
  const month = parseMonthIso(rawMonth) ?? currentMonthIso();
  const rawCurrency = typeof params.currency === "string" ? params.currency : "";
  const currency = isCurrency(rawCurrency) ? rawCurrency : undefined;
  const currentYear = Number(todayISO().slice(0, 4));
  const rawYear = typeof params.year === "string" ? params.year : "";
  const year = parseYearParam(rawYear) ?? currentYear;

  const exportQuery = new URLSearchParams(tab === "year" ? { year: String(year) } : { month });
  if (currency) exportQuery.set("currency", currency);
  exportQuery.set("lang", locale);

  const defaultPaymentDate = month !== currentMonthIso() ? `${month}-01` : undefined;

  // На вкладке «Итоги года» не читаем дебиторку/журнал; на «Обзоре» не считаем годовую сводку.
  const yearData =
    tab === "year"
      ? {
          yearRows: getYearTotals(year, currency),
          years: Array.from(new Set([currentYear, ...getPaymentYears()])).sort((a, b) => b - a),
          highlightMonth:
            Number(month.slice(0, 4)) === year ? Number(month.slice(5, 7)) : undefined,
        }
      : null;

  const overviewData =
    tab === "overview"
      ? (() => {
          const finance = getFinance(month, currency);
          const paymentProjects = getProjectOptions("payment");
          const allProjectsById = new Map(getProjectOptions("all").map((item) => [item.id, item]));
          const paymentProjectIds = new Set(paymentProjects.map((item) => item.id));
          const currencySet = new Set([
            ...Object.keys(finance.received),
            ...Object.keys(finance.tax),
            ...Object.keys(finance.debts),
          ]);
          const currencies = [...currencySet].sort((a, b) => {
            const ai = (CURRENCIES as readonly string[]).indexOf(a);
            const bi = (CURRENCIES as readonly string[]).indexOf(b);
            return (ai === -1 ? CURRENCIES.length : ai) - (bi === -1 ? CURRENCIES.length : bi);
          });
          const hasAnyData =
            currencies.length > 0 || finance.journal.length > 0 || finance.debtors.length > 0;
          return {
            ...finance,
            paymentProjects,
            allProjectsById,
            paymentProjectIds,
            currencies,
            hasAnyData,
            monthLabel: formatMonthLabel(month, locale),
          };
        })()
      : null;

  return (
    <div className="mx-auto max-w-6xl min-w-0">
      <PageHeader
        title={t.title}
        description={t.description}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {overviewData && overviewData.paymentProjects.length > 0 ? (
              <PaymentDialog
                projects={overviewData.paymentProjects}
                defaultCurrency={currency}
                defaultDate={defaultPaymentDate}
              />
            ) : null}
            <a
              href={`/api/export/payments?${exportQuery.toString()}`}
              download
              className={buttonVariants({ variant: "outline", size: "sm" })}
              title={tab === "year" ? t.exportYearCsvTitle : t.exportCsvTitle}
            >
              <Download className="h-4 w-4" />
              {tab === "year" ? t.exportYearCsv : t.exportCsv}
            </a>
          </div>
        }
      />

      {/* Вкладки «Обзор» / «Итоги года» + общий фильтр валюты */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex w-fit gap-1 rounded-lg border border-border bg-surface p-1">
          <Link
            href={`/finance${buildQuery({ month: month === currentMonthIso() ? undefined : month, currency })}`}
            aria-current={tab === "overview" ? "page" : undefined}
            className={cn(
              "flex items-center gap-1.5 rounded-md px-3 py-1 text-xs transition-colors",
              tab === "overview"
                ? "bg-surface-2 font-medium text-text shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                : "text-muted hover:text-text",
            )}
          >
            <Wallet className="h-3.5 w-3.5" />
            {t.tabOverview}
          </Link>
          <Link
            href={`/finance${buildQuery({ tab: "year", year: year === currentYear ? undefined : String(year), currency })}`}
            aria-current={tab === "year" ? "page" : undefined}
            className={cn(
              "flex items-center gap-1.5 rounded-md px-3 py-1 text-xs transition-colors",
              tab === "year"
                ? "bg-surface-2 font-medium text-text shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                : "text-muted hover:text-text",
            )}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            {t.tabYear}
          </Link>
        </div>

        <AutoSubmitForm
          key={`cur:${tab}:${month}:${year}:${currency ?? ""}`}
          className="flex items-center gap-2"
        >
          {tab === "year" ? <input type="hidden" name="tab" value="year" /> : null}
          {tab === "year" && year !== currentYear ? (
            <input type="hidden" name="year" value={String(year)} />
          ) : null}
          {tab === "overview" && month !== currentMonthIso() ? (
            <input type="hidden" name="month" value={month} />
          ) : null}
          <Select
            name="currency"
            defaultValue={currency ?? ""}
            aria-label={t.allCurrencies}
            className="w-40"
          >
            <option value="">{t.allCurrencies}</option>
            {CURRENCIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>
        </AutoSubmitForm>
      </div>

      {yearData ? (
        <YearSummary
          year={year}
          totals={yearData.yearRows}
          currentMonth={yearData.highlightMonth}
          currencyFilter={currency}
          headerAction={
            <AutoSubmitForm
              key={`year:${year}:${currency ?? ""}`}
              className="flex items-center gap-2"
            >
              <input type="hidden" name="tab" value="year" />
              {currency ? <input type="hidden" name="currency" value={currency} /> : null}
              <Select
                name="year"
                defaultValue={String(year)}
                aria-label={t.yearSelectLabel}
                className="h-8 w-28 text-xs"
              >
                {yearData.years.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </Select>
            </AutoSubmitForm>
          }
        />
      ) : overviewData ? (
        <div className="space-y-6">
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">
                {t.monthSummaryCardTitle(overviewData.monthLabel)}
              </h2>
              <MonthSwitcher month={month} basePath="/finance" extraParams={{ currency }} />
            </div>

            {overviewData.currencies.length > 0 ? (
              <FinanceSummaryStrip
                currencies={overviewData.currencies}
                received={overviewData.received}
                tax={overviewData.tax}
                debts={overviewData.debts}
                dict={dict}
              />
            ) : !overviewData.hasAnyData ? (
              <EmptyState
                icon={Wallet}
                title={t.emptyMonthIncome}
                description={currency ? t.noCurrencyIncome(currency) : t.journalEmpty}
                action={
                  currency ? (
                    <Link
                      href={`/finance${buildQuery({ month: month === currentMonthIso() ? undefined : month })}`}
                      className={buttonVariants({ variant: "secondary", size: "sm" })}
                    >
                      {t.allCurrencies}
                    </Link>
                  ) : overviewData.paymentProjects.length > 0 ? (
                    <PaymentDialog
                      projects={overviewData.paymentProjects}
                      defaultDate={defaultPaymentDate}
                    />
                  ) : undefined
                }
              />
            ) : (
              <p className="text-sm text-muted">
                {currency ? t.noCurrencyIncome(currency) : t.journalEmpty}
              </p>
            )}
          </section>

          {overviewData.hasAnyData ? (
            <>
              <FinanceDebtorsSection
                debtors={overviewData.debtors}
                paymentProjects={overviewData.paymentProjects}
                paymentProjectIds={overviewData.paymentProjectIds}
                locale={locale}
                dict={dict}
              />
              <FinanceJournalSection
                journal={overviewData.journal}
                monthLabel={overviewData.monthLabel}
                paymentProjects={overviewData.paymentProjects}
                paymentProjectIds={overviewData.paymentProjectIds}
                allProjectsById={overviewData.allProjectsById}
                locale={locale}
                dict={dict}
              />
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
