import Link from "next/link";
import { BarChart3, Download, Trash2, Wallet } from "lucide-react";
import { AutoSubmitForm } from "@/components/auto-submit-form";
import { CloseProjectDialog } from "@/components/close-project-dialog";
import { ConfirmButton } from "@/components/confirm-button";
import { EmptyState } from "@/components/empty-state";
import { PaymentDialog } from "@/components/forms/payment-dialog";
import { Money } from "@/components/money";
import { MonthSwitcher } from "@/components/month-switcher";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Table, Td, Th, Thead, Tr } from "@/components/ui/table";
import { YearSummary } from "@/components/year-summary";
import { deletePayment } from "@/lib/actions/payments";
import { getPaymentMethodLabel, getShortProjectStatusLabel } from "@/lib/constants";
import {
  currentMonthIso,
  formatDateSmart,
  formatMonthLabel,
  pluralDays,
  todayISO,
} from "@/lib/dates";
import { getServerDictionary } from "@/lib/i18n/server";
import { CURRENCIES, isCurrency } from "@/lib/money";
import { getFinance, getPaymentYears, getYearTotals } from "@/lib/queries/finance";
import { getProjectOptions } from "@/lib/queries/projects";
import { buildQuery } from "@/lib/url";
import { cn } from "@/lib/utils";

const STATUS_DOT: Record<string, string> = {
  DISCUSSION: "bg-muted",
  AWAITING_MATERIAL: "bg-warning",
  IN_PROGRESS: "bg-accent",
  REVIEW: "bg-warning",
  REVISIONS: "bg-warning",
  DELIVERY: "bg-success",
};

export default async function FinancePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale, dict } = await getServerDictionary();
  const t = dict.finance;
  const pd = dict.projectDetail;

  const params = await searchParams;
  const tab = params.tab === "year" ? "year" : "overview";
  const rawMonth = typeof params.month === "string" ? params.month : "";
  const month = /^\d{4}-\d{2}$/.test(rawMonth) ? rawMonth : currentMonthIso();
  const currency =
    typeof params.currency === "string" && params.currency !== "" ? params.currency : undefined;
  const currentYear = Number(todayISO().slice(0, 4));
  const parsedYear = Number(params.year);
  const year =
    Number.isInteger(parsedYear) && parsedYear > 1900 && parsedYear < 2200
      ? parsedYear
      : currentYear;

  const { journal, received, tax, debts, debtors } = getFinance(month, currency);
  const yearRows = getYearTotals(year, currency);
  const years = Array.from(new Set([currentYear, ...getPaymentYears()])).sort((a, b) => b - a);
  const paymentProjects = getProjectOptions("payment");
  const allProjectsById = new Map(getProjectOptions("all").map((item) => [item.id, item]));
  const paymentProjectIds = new Set(paymentProjects.map((item) => item.id));

  const currencySet = new Set([
    ...Object.keys(received),
    ...Object.keys(tax),
    ...Object.keys(debts),
  ]);
  const currencies = [...currencySet].sort((a, b) => {
    const ai = (CURRENCIES as readonly string[]).indexOf(a);
    const bi = (CURRENCIES as readonly string[]).indexOf(b);
    return (ai === -1 ? CURRENCIES.length : ai) - (bi === -1 ? CURRENCIES.length : bi);
  });

  const exportQuery = new URLSearchParams(tab === "year" ? { year: String(year) } : { month });
  if (currency) exportQuery.set("currency", currency);
  exportQuery.set("lang", locale);

  const monthOfSelected = Number(month.slice(5, 7));
  const highlightMonth = Number(month.slice(0, 4)) === year ? monthOfSelected : undefined;
  const hasAnyData =
    currencies.length > 0 || yearRows.length > 0 || journal.length > 0 || debtors.length > 0;
  const monthLabel = formatMonthLabel(month, locale);

  return (
    <div className="mx-auto max-w-6xl min-w-0">
      <PageHeader
        title={t.title}
        description={t.description}
        actions={
          <a
            href={`/api/export/payments?${exportQuery.toString()}`}
            download
            className={buttonVariants({ variant: "outline", size: "sm" })}
            title={tab === "year" ? t.exportYearCsvTitle : t.exportCsvTitle}
          >
            <Download className="h-4 w-4" />
            {tab === "year" ? t.exportYearCsv : t.exportCsv}
          </a>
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
            className="w-36"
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

      {tab === "year" ? (
        <YearSummary
          year={year}
          totals={yearRows}
          currentMonth={highlightMonth}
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
                {years.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </Select>
            </AutoSubmitForm>
          }
        />
      ) : (
        <div className="space-y-6">
          {/* 1. Сводка месяца с локальным переключением месяца */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">{t.monthSummaryCardTitle(monthLabel)}</h2>
              <MonthSwitcher month={month} basePath="/finance" extraParams={{ currency }} />
            </div>

            {currencies.length > 0 ? (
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
                                <Money
                                  minor={tax[item] ?? 0}
                                  currency={item}
                                  className="font-medium"
                                />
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
            ) : !hasAnyData ? (
              <EmptyState
                icon={Wallet}
                title={t.emptyMonthIncome}
                description={currency ? t.noCurrencyIncome : t.journalEmpty}
                action={
                  currency ? (
                    <Link
                      href={`/finance${buildQuery({ month: month === currentMonthIso() ? undefined : month })}`}
                      className={buttonVariants({ variant: "secondary", size: "sm" })}
                    >
                      {t.allCurrencies}
                    </Link>
                  ) : undefined
                }
              />
            ) : (
              <p className="text-sm text-muted">{t.noCurrencyIncome}</p>
            )}
          </section>

          {hasAnyData ? (
            <>
              {/* 2. Дебиторка — сразу на первом экране */}
              <section id="debtors" className="scroll-mt-4 space-y-2">
                <h2 className="text-sm font-semibold">
                  {t.receivablesTitle} ({debtors.length})
                </h2>
                {debtors.length === 0 ? (
                  <p className="text-sm text-muted">{t.receivablesEmpty}</p>
                ) : (
                  <>
                    <div className="space-y-2.5 md:hidden">
                      {debtors.map((row) => {
                        const isDelivery =
                          row.project.archivedAt == null && row.project.status === "DELIVERY";
                        const dialogProjects = paymentProjectIds.has(row.project.id)
                          ? paymentProjects
                          : [
                              ...paymentProjects,
                              {
                                id: row.project.id,
                                title: row.project.title,
                                currency: row.project.currency,
                                debtMinor: row.debtMinor,
                              },
                            ];
                        const statusLabel =
                          row.project.archivedAt != null
                            ? pd.badgeCompleted
                            : getShortProjectStatusLabel(row.project.status, locale);
                        const statusDot =
                          row.project.archivedAt != null
                            ? "bg-success/70"
                            : (STATUS_DOT[row.project.status] ?? "bg-muted");
                        return (
                          <div
                            key={row.project.id}
                            className="rounded-xl border border-border bg-surface p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]"
                          >
                            <div className="flex items-start justify-between gap-2.5">
                              <div className="min-w-0 flex-1">
                                <Link
                                  href={`/projects/${row.project.id}`}
                                  className="block break-words text-sm font-medium leading-snug hover:text-accent"
                                >
                                  {row.project.title}
                                </Link>
                                <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
                                  <span>{row.project.clientName ?? dict.common.noClient}</span>
                                  <span>·</span>
                                  <span className="inline-flex items-center gap-1">
                                    <span
                                      aria-hidden="true"
                                      className={cn("h-1.5 w-1.5 rounded-full", statusDot)}
                                    />
                                    {statusLabel}
                                  </span>
                                </p>
                              </div>

                              <Money
                                minor={row.debtMinor}
                                currency={row.project.currency}
                                className={cn(
                                  "shrink-0 whitespace-nowrap text-sm font-semibold",
                                  row.overdue ? "text-danger" : "text-text",
                                )}
                              />
                            </div>

                            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border/60 pt-2.5">
                              <span
                                className={cn(
                                  "text-xs",
                                  row.overdue ? "font-medium text-danger" : "text-muted",
                                )}
                              >
                                {row.overdue
                                  ? `${t.overduePrefix} ${pluralDays(row.overdueDays, locale)}`
                                  : t.noDelayLabel}
                              </span>
                              {isDelivery ? (
                                <CloseProjectDialog
                                  projectId={row.project.id}
                                  projectTitle={row.project.title}
                                  currency={row.project.currency}
                                  debtMinor={row.debtMinor}
                                  compact
                                  compactLabel={dict.dashboard.paymentButton}
                                  className="h-8 px-3 text-xs"
                                />
                              ) : (
                                <PaymentDialog
                                  projects={dialogProjects}
                                  defaultProjectId={row.project.id}
                                  defaultCurrency={row.project.currency}
                                  prefillAmount={row.debtMinor}
                                  triggerLabel={dict.dashboard.paymentButton}
                                />
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="hidden md:block">
                      <Table constrainHeight={false}>
                        <Thead>
                          <tr>
                            <Th>{t.colProject}</Th>
                            <Th>{t.colClient}</Th>
                            <Th>{t.colStatus}</Th>
                            <Th>{dict.dialogs.project.currencyLabel}</Th>
                            <Th className="text-right">{t.colDebt}</Th>
                            <Th className="text-right">{t.overdueDaysCol}</Th>
                            <Th className="w-28" />
                          </tr>
                        </Thead>
                        <tbody>
                          {debtors.map((row) => {
                            const isDelivery =
                              row.project.archivedAt == null && row.project.status === "DELIVERY";
                            const statusLabel =
                              row.project.archivedAt != null
                                ? pd.badgeCompleted
                                : getShortProjectStatusLabel(row.project.status, locale);
                            const statusDot =
                              row.project.archivedAt != null
                                ? "bg-success/70"
                                : (STATUS_DOT[row.project.status] ?? "bg-muted");
                            return (
                              <Tr key={row.project.id}>
                                <Td>
                                  <Link
                                    href={`/projects/${row.project.id}`}
                                    className="font-medium hover:text-accent"
                                  >
                                    {row.project.title}
                                  </Link>
                                </Td>
                                <Td className="text-muted">{row.project.clientName ?? "—"}</Td>
                                <Td className="whitespace-nowrap">
                                  <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                                    <span
                                      aria-hidden="true"
                                      className={cn("h-1.5 w-1.5 shrink-0 rounded-full", statusDot)}
                                    />
                                    <span>{statusLabel}</span>
                                  </span>
                                </Td>
                                <Td className="text-muted">{row.project.currency}</Td>
                                <Td className="text-right">
                                  <Money
                                    minor={row.debtMinor}
                                    currency={row.project.currency}
                                    className={cn(
                                      "font-medium",
                                      row.overdue ? "text-danger" : "text-text",
                                    )}
                                  />
                                </Td>
                                <Td
                                  className={cn(
                                    "text-right",
                                    row.overdue ? "font-medium text-danger" : "text-muted",
                                  )}
                                >
                                  {row.overdue ? pluralDays(row.overdueDays, locale) : "—"}
                                </Td>
                                <Td className="text-right">
                                  {isDelivery ? (
                                    <CloseProjectDialog
                                      projectId={row.project.id}
                                      projectTitle={row.project.title}
                                      currency={row.project.currency}
                                      debtMinor={row.debtMinor}
                                      compact
                                      compactLabel={dict.dashboard.paymentButton}
                                      className="h-8 px-3 text-xs"
                                    />
                                  ) : (
                                    <PaymentDialog
                                      projects={
                                        paymentProjectIds.has(row.project.id)
                                          ? paymentProjects
                                          : [
                                              ...paymentProjects,
                                              {
                                                id: row.project.id,
                                                title: row.project.title,
                                                currency: row.project.currency,
                                                debtMinor: row.debtMinor,
                                              },
                                            ]
                                      }
                                      defaultProjectId={row.project.id}
                                      defaultCurrency={row.project.currency}
                                      prefillAmount={row.debtMinor}
                                      triggerLabel={dict.dashboard.paymentButton}
                                    />
                                  )}
                                </Td>
                              </Tr>
                            );
                          })}
                        </tbody>
                      </Table>
                    </div>
                  </>
                )}
              </section>

              {/* 3. Журнал платежей за выбранный месяц */}
              <section className="space-y-2">
                <h2 className="text-sm font-semibold">
                  {t.journalTitle} · {monthLabel} ({journal.length})
                </h2>
                {journal.length === 0 ? (
                  <p className="text-sm text-muted">{t.journalEmpty}</p>
                ) : (
                  <>
                    <div className="space-y-2.5 md:hidden">
                      {journal.map(({ payment, project }) => {
                        const editProjects =
                          paymentProjectIds.has(payment.projectId) ||
                          !allProjectsById.has(payment.projectId)
                            ? paymentProjects
                            : [...paymentProjects, allProjectsById.get(payment.projectId)!];
                        return (
                          <div
                            key={payment.id}
                            className="rounded-xl border border-border bg-surface p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]"
                          >
                            <div className="flex items-start justify-between gap-2.5">
                              <div className="min-w-0 flex-1">
                                {project ? (
                                  <Link
                                    href={`/projects/${project.id}`}
                                    className="block break-words text-sm font-medium leading-snug hover:text-accent"
                                  >
                                    {project.title}
                                  </Link>
                                ) : (
                                  <span className="text-sm font-medium text-muted">—</span>
                                )}
                                <p className="mt-0.5 text-xs text-muted">
                                  <span className="tabular text-text/80">
                                    {formatDateSmart(payment.paidAt, undefined, locale)}
                                  </span>
                                  {" · "}
                                  {getPaymentMethodLabel(payment.method, locale)}
                                  {project?.clientName ? ` · ${project.clientName}` : ""}
                                </p>
                              </div>

                              <div className="shrink-0 text-right">
                                <Money
                                  minor={payment.amountMinor}
                                  currency={payment.currency}
                                  className="whitespace-nowrap text-sm font-semibold text-success"
                                />
                                {project &&
                                payment.currency !== project.currency &&
                                payment.fxRateToProject != null &&
                                isCurrency(project.currency) ? (
                                  <div className="text-[11px] tabular text-muted">
                                    {t.fxRatePrefix} {payment.fxRateToProject} →{" "}
                                    <Money
                                      minor={Math.round(
                                        payment.amountMinor * payment.fxRateToProject,
                                      )}
                                      currency={project.currency}
                                    />
                                  </div>
                                ) : null}
                              </div>
                            </div>

                            <div className="mt-2 flex items-center justify-between gap-2">
                              <p className="min-w-0 flex-1 break-words text-xs text-muted">
                                {payment.note ?? ""}
                              </p>
                              <div className="flex shrink-0 items-center gap-0.5">
                                <PaymentDialog projects={editProjects} payment={payment} />
                                <ConfirmButton
                                  action={deletePayment}
                                  fields={{ id: payment.id, projectId: payment.projectId }}
                                  label={dict.common.delete}
                                  title={pd.paymentDeleteTitle}
                                  ariaLabel={pd.paymentDeleteTitle}
                                  icon={<Trash2 className="h-3.5 w-3.5" />}
                                  iconOnly
                                  confirmTitle={pd.paymentDeleteTitle}
                                  details={[
                                    {
                                      key: "amount",
                                      label: (
                                        <>
                                          {pd.amountLabel}{" "}
                                          <Money
                                            minor={payment.amountMinor}
                                            currency={
                                              isCurrency(payment.currency)
                                                ? payment.currency
                                                : "RUB"
                                            }
                                          />
                                        </>
                                      ),
                                    },
                                    ...(project
                                      ? [
                                          {
                                            key: "project",
                                            label: `${pd.projectLabel} ${project.title}`,
                                            muted: true,
                                          },
                                        ]
                                      : []),
                                    {
                                      key: "date",
                                      label: `${pd.dateLabel} ${formatDateSmart(payment.paidAt, undefined, locale)}`,
                                      muted: true,
                                    },
                                  ]}
                                  destructive
                                  variant="ghost"
                                  successText={dict.time.deletedToast}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="hidden md:block">
                      <Table constrainHeight={false}>
                        <Thead>
                          <tr>
                            <Th>{t.colDate}</Th>
                            <Th>{t.colProject}</Th>
                            <Th>{t.colClient}</Th>
                            <Th className="text-right">{t.colAmount}</Th>
                            <Th>{t.colMethod}</Th>
                            <Th>{t.colNote}</Th>
                            <Th className="w-20" />
                          </tr>
                        </Thead>
                        <tbody>
                          {journal.map(({ payment, project }) => (
                            <Tr key={payment.id}>
                              <Td className="whitespace-nowrap tabular text-muted">
                                {formatDateSmart(payment.paidAt, undefined, locale)}
                              </Td>
                              <Td>
                                {project ? (
                                  <Link
                                    href={`/projects/${project.id}`}
                                    className="hover:text-accent"
                                  >
                                    {project.title}
                                  </Link>
                                ) : (
                                  "—"
                                )}
                              </Td>
                              <Td className="text-muted">{project?.clientName ?? "—"}</Td>
                              <Td className="text-right">
                                <Money minor={payment.amountMinor} currency={payment.currency} />
                                {project &&
                                payment.currency !== project.currency &&
                                payment.fxRateToProject != null &&
                                isCurrency(project.currency) ? (
                                  <div className="text-xs tabular text-muted">
                                    {t.fxRatePrefix} {payment.fxRateToProject} →{" "}
                                    <Money
                                      minor={Math.round(
                                        payment.amountMinor * payment.fxRateToProject,
                                      )}
                                      currency={project.currency}
                                    />
                                  </div>
                                ) : null}
                              </Td>
                              <Td className="text-muted">
                                {getPaymentMethodLabel(payment.method, locale)}
                              </Td>
                              <Td className="text-muted">{payment.note ?? "—"}</Td>
                              <Td className="text-right">
                                <div className="flex items-center justify-end gap-0.5 opacity-80 transition-opacity focus-within:opacity-100 sm:opacity-45 sm:group-hover:opacity-100">
                                  <PaymentDialog
                                    projects={
                                      paymentProjectIds.has(payment.projectId) ||
                                      !allProjectsById.has(payment.projectId)
                                        ? paymentProjects
                                        : [
                                            ...paymentProjects,
                                            allProjectsById.get(payment.projectId)!,
                                          ]
                                    }
                                    payment={payment}
                                  />
                                  <ConfirmButton
                                    action={deletePayment}
                                    fields={{ id: payment.id, projectId: payment.projectId }}
                                    label={dict.common.delete}
                                    title={pd.paymentDeleteTitle}
                                    ariaLabel={pd.paymentDeleteTitle}
                                    icon={<Trash2 className="h-3.5 w-3.5" />}
                                    iconOnly
                                    confirmTitle={pd.paymentDeleteTitle}
                                    details={[
                                      {
                                        key: "amount",
                                        label: (
                                          <>
                                            {pd.amountLabel}{" "}
                                            <Money
                                              minor={payment.amountMinor}
                                              currency={
                                                isCurrency(payment.currency)
                                                  ? payment.currency
                                                  : "RUB"
                                              }
                                            />
                                          </>
                                        ),
                                      },
                                      ...(project
                                        ? [
                                            {
                                              key: "project",
                                              label: `${pd.projectLabel} ${project.title}`,
                                              muted: true,
                                            },
                                          ]
                                        : []),
                                      {
                                        key: "date",
                                        label: `${pd.dateLabel} ${formatDateSmart(payment.paidAt, undefined, locale)}`,
                                        muted: true,
                                      },
                                    ]}
                                    destructive
                                    variant="ghost"
                                    successText={dict.time.deletedToast}
                                  />
                                </div>
                              </Td>
                            </Tr>
                          ))}
                        </tbody>
                      </Table>
                    </div>
                  </>
                )}
              </section>
            </>
          ) : null}
        </div>
      )}
    </div>
  );
}
