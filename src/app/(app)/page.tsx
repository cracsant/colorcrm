import Link from "next/link";
import { AlertTriangle, CheckCircle2, Inbox, Send, Wallet } from "lucide-react";
import { CloseProjectDialog } from "@/components/close-project-dialog";
import { DueDate } from "@/components/due-date";
import { EmptyState } from "@/components/empty-state";
import { PaymentDialog } from "@/components/forms/payment-dialog";
import { ProjectDialog } from "@/components/forms/project-dialog";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/page-header";
import { QuickAddHourButton } from "@/components/quick-add-hour";
import { StatusAge } from "@/components/status-age";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { pluralDays, pluralProjects } from "@/lib/dates";
import { getServerDictionary } from "@/lib/i18n/server";
import { getDashboard } from "@/lib/queries/dashboard";
import {
  getClientSuggestions,
  getProjectOptions,
  type ProjectSummary,
} from "@/lib/queries/projects";
import { cn } from "@/lib/utils";

function ProjectRow({
  row,
  noClientLabel,
  badge,
  trailing,
  actions,
}: {
  row: ProjectSummary;
  noClientLabel: string;
  badge?: React.ReactNode;
  trailing?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <li className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-lg px-2.5 py-2 transition-colors hover:bg-surface-2/80 sm:flex-nowrap">
      <Link
        href={`/projects/${row.project.id}`}
        className="flex min-w-0 flex-1 flex-col items-stretch gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-x-3"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="break-words text-sm font-medium leading-snug text-text sm:truncate">
              {row.project.title}
            </p>
            {badge}
          </div>
          <p className="mt-0.5 truncate text-xs text-muted">
            {row.project.clientName ?? noClientLabel}
            {row.project.unitsTotal ? ` · ${row.project.unitsDone}/${row.project.unitsTotal}` : ""}
          </p>
        </div>
        {trailing ? <div className="shrink-0">{trailing}</div> : null}
      </Link>
      {actions ? (
        <div className="flex w-full shrink-0 items-center justify-end gap-1.5 sm:w-auto">
          {actions}
        </div>
      ) : null}
    </li>
  );
}

export default async function DashboardPage() {
  const { locale, dict } = await getServerDictionary();
  const t = dict.dashboard;

  const {
    burning,
    overduePayments,
    awaitingMe,
    awaitingClient,
    topDebtors,
    totalDebtorsCount,
    debtsByCurrency,
    hasOverdue,
    urgentUniqueCount,
  } = getDashboard();
  const paymentProjects = getProjectOptions("payment");
  const paymentProjectIds = new Set(paymentProjects.map((item) => item.id));
  const clientSuggestions = getClientSuggestions();

  const debtEntries = Object.entries(debtsByCurrency);
  const isEmpty =
    burning.length === 0 &&
    overduePayments.length === 0 &&
    debtEntries.length === 0 &&
    awaitingMe.length === 0 &&
    awaitingClient.length === 0;

  const burningIds = new Set(burning.map((row) => row.project.id));
  const overduePaymentOnly = overduePayments.filter((row) => !burningIds.has(row.project.id));
  const showUrgentBanner = burning.length > 0 || overduePaymentOnly.length > 0;

  function optionsForPayment(row: ProjectSummary) {
    if (paymentProjectIds.has(row.project.id)) return paymentProjects;
    return [
      ...paymentProjects,
      {
        id: row.project.id,
        title: row.project.title,
        currency: row.project.currency,
        debtMinor: row.debtMinor,
      },
    ];
  }

  return (
    <div className="max-w-6xl min-w-0">
      <PageHeader title={t.title} description={t.description} />

      {isEmpty ? (
        <EmptyState
          icon={CheckCircle2}
          title={t.emptyTitle}
          description={t.emptyDescription}
          action={
            <ProjectDialog clientSuggestions={clientSuggestions} triggerLabel={t.addProject} />
          }
        />
      ) : (
        <div className="space-y-5">
          {/* KPI-полоса: вся картина за пару секунд (2×2 на телефоне, 4 в ряд на десктопе) */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
            <div className="min-w-0 rounded-xl border border-border bg-surface px-3.5 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] sm:px-4">
              <p className="text-xs font-medium text-muted">{t.kpiAwaitingMe}</p>
              <p className="mt-1 text-2xl font-semibold tracking-tight tabular">
                {awaitingMe.length}
              </p>
              <p className="mt-0.5 text-xs text-muted">{t.kpiAwaitingMeSub}</p>
            </div>

            <div className="min-w-0 rounded-xl border border-border bg-surface px-3.5 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] sm:px-4">
              <p className="text-xs font-medium text-muted">{t.kpiAwaitingClient}</p>
              <p className="mt-1 text-2xl font-semibold tracking-tight tabular">
                {awaitingClient.length}
              </p>
              <p className="mt-0.5 text-xs text-muted">{t.kpiAwaitingClientSub}</p>
            </div>

            <div
              className={cn(
                "min-w-0 rounded-xl border border-border bg-surface px-3.5 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] sm:px-4",
                hasOverdue
                  ? "border-l-2 border-l-danger"
                  : urgentUniqueCount > 0
                    ? "border-l-2 border-l-warning"
                    : null,
              )}
            >
              <p className="text-xs font-medium text-muted">{t.kpiSchedule}</p>
              <p
                className={cn(
                  "mt-1 text-2xl font-semibold tracking-tight tabular",
                  hasOverdue ? "text-danger" : urgentUniqueCount > 0 ? "text-warning" : "text-text",
                )}
              >
                {urgentUniqueCount}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                {hasOverdue
                  ? t.kpiScheduleOverdue
                  : urgentUniqueCount > 0
                    ? t.kpiScheduleBurning
                    : t.kpiScheduleOnTrack}
              </p>
            </div>

            <div className="min-w-0 rounded-xl border border-border bg-surface px-3.5 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] sm:px-4">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <p className="text-xs font-medium text-muted">{t.kpiDebtors}</p>
                {totalDebtorsCount > 0 ? (
                  <Link
                    href="/finance#debtors"
                    className="whitespace-nowrap text-[11px] text-muted hover:text-accent"
                  >
                    {pluralProjects(totalDebtorsCount, locale)} →
                  </Link>
                ) : null}
              </div>
              {debtEntries.length === 0 ? (
                <>
                  <p className="mt-1 text-2xl font-semibold tracking-tight tabular text-muted">0</p>
                  <p className="mt-0.5 text-xs text-muted">{t.kpiNoDebt}</p>
                </>
              ) : (
                <div className="mt-1 space-y-0.5">
                  {debtEntries.map(([currency, total]) => (
                    <div
                      key={currency}
                      className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5"
                    >
                      <Money
                        minor={total.total}
                        currency={currency}
                        className="text-base font-semibold leading-tight sm:text-lg"
                      />
                      {total.overdue > 0 ? (
                        <span className="text-[11px] text-danger">
                          {t.kpiOverduePrefix} <Money minor={total.overdue} currency={currency} />
                        </span>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Верхний блок срочного: дедлайны ≤ 3 дн + просроченные оплаты */}
          {showUrgentBanner ? (
            <Card className={cn("border-l-2", hasOverdue ? "border-l-danger" : "border-l-warning")}>
              <CardHeader className="py-3">
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle
                    className={cn("h-4 w-4", hasOverdue ? "text-danger" : "text-warning")}
                  />
                  {hasOverdue ? t.urgentBannerTitle : t.burningOnlyTitle} ({urgentUniqueCount})
                </CardTitle>
              </CardHeader>
              <CardContent className="py-2.5">
                <ul className="space-y-0.5">
                  {burning.map((row) => (
                    <ProjectRow
                      key={`burn-${row.project.id}`}
                      row={row}
                      noClientLabel={dict.common.noClient}
                      trailing={
                        <div className="flex flex-col items-start gap-0.5 sm:items-end sm:text-right">
                          <DueDate iso={row.project.deadline} mode={row.project.deadlineMode} />
                          {row.overdue ? (
                            <span className="text-[11px] font-medium text-danger">
                              {t.badgePaymentOverdue(pluralDays(row.overdueDays, locale))} ·{" "}
                              <Money minor={row.debtMinor} currency={row.project.currency} />
                            </span>
                          ) : null}
                        </div>
                      }
                      actions={
                        <>
                          {row.overdue ? (
                            <PaymentDialog
                              projects={optionsForPayment(row)}
                              defaultProjectId={row.project.id}
                              defaultCurrency={row.project.currency}
                              prefillAmount={row.debtMinor}
                              triggerLabel={t.paidButton}
                              triggerClassName="h-6 px-2 text-[11px]"
                            />
                          ) : null}
                          {row.project.status === "DELIVERY" ? (
                            <CloseProjectDialog
                              projectId={row.project.id}
                              projectTitle={row.project.title}
                              currency={row.project.currency}
                              debtMinor={row.debtMinor}
                              compact
                            />
                          ) : null}
                        </>
                      }
                    />
                  ))}

                  {overduePaymentOnly.map((row) => (
                    <ProjectRow
                      key={`pay-${row.project.id}`}
                      row={row}
                      noClientLabel={dict.common.noClient}
                      badge={
                        row.project.archivedAt != null ? (
                          <Badge variant="default" className="text-[10px]">
                            {dict.projectDetail.badgeCompleted}
                          </Badge>
                        ) : undefined
                      }
                      trailing={
                        <div className="flex flex-col items-start gap-0.5 sm:items-end sm:text-right">
                          <Money
                            minor={row.debtMinor}
                            currency={row.project.currency}
                            className="text-xs font-medium text-danger"
                          />
                          <span className="text-[11px] text-danger">
                            {t.badgePaymentOverdue(pluralDays(row.overdueDays, locale))}
                          </span>
                        </div>
                      }
                      actions={
                        <PaymentDialog
                          projects={optionsForPayment(row)}
                          defaultProjectId={row.project.id}
                          defaultCurrency={row.project.currency}
                          prefillAmount={row.debtMinor}
                          triggerLabel={t.paidButton}
                          triggerClassName="h-6 px-2 text-[11px]"
                        />
                      }
                    />
                  ))}
                </ul>
              </CardContent>
            </Card>
          ) : null}

          {/* Основная двухколоночная сетка 60/40 */}
          <div className="grid min-w-0 gap-4 lg:grid-cols-12">
            <Card className="min-w-0 lg:col-span-7">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Inbox className="h-4 w-4 text-accent" /> {t.awaitingMeTitle} ({awaitingMe.length}
                  )
                </CardTitle>
              </CardHeader>
              <CardContent>
                {awaitingMe.length === 0 ? (
                  <p className="text-sm text-muted">{t.awaitingMeEmpty}</p>
                ) : (
                  <ul className="space-y-0.5">
                    {awaitingMe.map((row) => (
                      <ProjectRow
                        key={row.project.id}
                        row={row}
                        noClientLabel={dict.common.noClient}
                        trailing={
                          <div className="flex flex-col items-start gap-1 sm:items-end sm:whitespace-nowrap">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <StatusBadge status={row.project.status} />
                              <StatusAge since={row.project.statusChangedAt} />
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-[11px]">
                              {row.project.deadlineMode === "DATE" && row.project.deadline ? (
                                <DueDate
                                  iso={row.project.deadline}
                                  mode={row.project.deadlineMode}
                                  className="text-[11px]"
                                />
                              ) : null}
                              {row.billable && row.debtMinor > 0 ? (
                                <span
                                  className={cn(
                                    "font-medium",
                                    row.overdue ? "text-danger" : "text-warning",
                                  )}
                                >
                                  {t.debtPrefix}{" "}
                                  <Money minor={row.debtMinor} currency={row.project.currency} />
                                </span>
                              ) : row.debtMinor < 0 ? (
                                <span className="font-medium text-success">
                                  {t.advancePrefix}{" "}
                                  <Money
                                    minor={Math.abs(row.debtMinor)}
                                    currency={row.project.currency}
                                  />
                                </span>
                              ) : null}
                            </div>
                          </div>
                        }
                        actions={
                          <>
                            {row.project.billingType === "HOURLY" ? (
                              <QuickAddHourButton
                                projectId={row.project.id}
                                projectTitle={row.project.title}
                              />
                            ) : null}
                            {row.project.status === "DELIVERY" ? (
                              <CloseProjectDialog
                                projectId={row.project.id}
                                projectTitle={row.project.title}
                                currency={row.project.currency}
                                debtMinor={row.debtMinor}
                                compact
                              />
                            ) : null}
                          </>
                        }
                      />
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <div className="min-w-0 space-y-4 lg:col-span-5">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Send className="h-4 w-4 text-warning" /> {t.awaitingClientTitle} (
                    {awaitingClient.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {awaitingClient.length === 0 ? (
                    <p className="text-sm text-muted">{t.awaitingClientEmpty}</p>
                  ) : (
                    <ul className="space-y-0.5">
                      {awaitingClient.map((row) => (
                        <ProjectRow
                          key={row.project.id}
                          row={row}
                          noClientLabel={dict.common.noClient}
                          trailing={
                            <div className="flex flex-row items-center gap-2 sm:flex-col sm:items-end sm:gap-0.5 sm:whitespace-nowrap">
                              <StatusBadge status={row.project.status} />
                              <StatusAge since={row.project.statusChangedAt} />
                            </div>
                          }
                        />
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2">
                    <Wallet className="h-4 w-4 text-accent" /> {t.debtorsTitle} ({totalDebtorsCount}
                    )
                  </CardTitle>
                  <Link href="/finance#debtors" className="text-xs text-muted hover:text-accent">
                    {t.allReceivables}
                  </Link>
                </CardHeader>
                <CardContent>
                  {topDebtors.length === 0 ? (
                    <p className="text-sm text-muted">{t.debtorsEmpty}</p>
                  ) : (
                    <div className="space-y-3">
                      <ul className="space-y-0.5">
                        {topDebtors.map((row) => (
                          <ProjectRow
                            key={row.project.id}
                            row={row}
                            noClientLabel={dict.common.noClient}
                            badge={
                              row.project.archivedAt != null ? (
                                <Badge variant="default" className="text-[10px]">
                                  {dict.projectDetail.badgeCompleted}
                                </Badge>
                              ) : undefined
                            }
                            trailing={
                              <div className="flex flex-row items-center gap-2 sm:flex-col sm:items-end sm:gap-0.5 sm:whitespace-nowrap">
                                <Money
                                  minor={row.debtMinor}
                                  currency={row.project.currency}
                                  className="text-xs font-medium text-danger"
                                />
                                {row.overdue ? (
                                  <span className="text-[11px] text-danger">
                                    +{pluralDays(row.overdueDays, locale)}
                                  </span>
                                ) : null}
                              </div>
                            }
                            actions={
                              <PaymentDialog
                                projects={optionsForPayment(row)}
                                defaultProjectId={row.project.id}
                                defaultCurrency={row.project.currency}
                                prefillAmount={row.debtMinor}
                                triggerLabel={t.paidButton}
                                triggerClassName="h-6 px-2 text-[11px]"
                              />
                            }
                          />
                        ))}
                      </ul>
                      <p className="text-xs text-muted">{t.debtorsFootnote}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
