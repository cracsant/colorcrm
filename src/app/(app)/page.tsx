import Link from "next/link";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { CloseProjectDialog } from "@/components/close-project-dialog";
import { CollapsibleList } from "@/components/collapsible-list";
import { DueDate } from "@/components/due-date";
import { EmptyState } from "@/components/empty-state";
import { PaymentDialog } from "@/components/forms/payment-dialog";
import { ProjectDialog } from "@/components/forms/project-dialog";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/page-header";
import { QuickAddHourButton } from "@/components/quick-add-hour";
import { getShortProjectStatusLabel, STATUS_DOT_CLASS } from "@/lib/constants";
import { formatTodayHeader, pluralDays } from "@/lib/dates";
import { getServerDictionary } from "@/lib/i18n/server";
import { getDashboard } from "@/lib/queries/dashboard";
import {
  getClientSuggestions,
  getProjectOptions,
  type ProjectSummary,
} from "@/lib/queries/projects";
import { cn } from "@/lib/utils";

function SectionCard({
  id,
  title,
  count,
  headerRight,
  children,
}: {
  id?: string;
  title: string;
  count: number;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-4 overflow-hidden rounded-xl border border-border bg-surface shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border/60 px-4 py-2.5">
        <h2 className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted">
          <span>{title}</span>
          <span className="tabular text-text/80">{count}</span>
        </h2>
        {headerRight ? <div className="shrink-0">{headerRight}</div> : null}
      </div>
      <div>{children}</div>
    </section>
  );
}

function DashboardRow({
  row,
  inlineBadge,
  meta,
  actions,
  stackClient = false,
}: {
  row: ProjectSummary;
  inlineBadge?: React.ReactNode;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  stackClient?: boolean;
}) {
  const href = `/projects/${row.project.id}`;
  const hasRight = Boolean(meta || actions);

  return (
    <li className="group flex min-w-0 flex-col gap-1.5 px-3 py-2 transition-colors hover:bg-surface-2/60 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-3.5">
      <Link href={href} className="min-w-0 flex-1">
        <div className="flex min-w-0 items-baseline gap-1.5">
          <span
            className="min-w-0 shrink break-words text-sm font-medium leading-snug text-text transition-colors group-hover:text-accent sm:truncate"
            title={row.project.title}
          >
            {row.project.title}
          </span>
          {inlineBadge}
          {!stackClient && row.project.clientName ? (
            <span
              className="hidden min-w-0 shrink-[5] truncate text-xs text-muted sm:inline"
              title={row.project.clientName}
            >
              · {row.project.clientName}
            </span>
          ) : null}
        </div>
        {row.project.clientName ? (
          <p
            className={cn("mt-0.5 truncate text-xs text-muted", !stackClient && "sm:hidden")}
            title={row.project.clientName}
          >
            {row.project.clientName}
          </p>
        ) : null}
      </Link>

      {hasRight ? (
        <div className="flex items-center justify-between gap-2 sm:shrink-0 sm:justify-end sm:gap-2.5">
          {meta ? (
            <Link
              href={href}
              className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs"
            >
              {meta}
            </Link>
          ) : (
            <span />
          )}
          {actions ? (
            <div className="flex shrink-0 items-center gap-1.5 transition-opacity sm:opacity-75 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
              {actions}
            </div>
          ) : null}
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
    inWork,
    readyToClose,
    discussions,
    awaitingClient,
    awaitingPayment,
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
    inWork.length === 0 &&
    readyToClose.length === 0 &&
    discussions.length === 0 &&
    awaitingClient.length === 0 &&
    awaitingPayment.length === 0 &&
    debtEntries.length === 0;

  const burningIds = new Set(burning.map((row) => row.project.id));
  const overduePaymentOnly = overduePayments.filter((row) => !burningIds.has(row.project.id));
  const showUrgentBanner = burning.length > 0 || overduePaymentOnly.length > 0;
  const todayLabel = formatTodayHeader(new Date(), locale);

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
    <div className="mx-auto max-w-6xl min-w-0">
      <PageHeader title={t.title} description={todayLabel} />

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
        <div className="space-y-4">
          {/* Единая компактная полоса-сводка (2×2 на телефоне, 4 колонки на десктопе) */}
          <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
            <div className="grid grid-cols-2 divide-y divide-border/70 max-lg:[&>*:nth-child(odd)]:border-r max-lg:[&>*:nth-child(odd)]:border-border/70 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
              <a
                href="#in-work"
                className="min-w-0 px-3.5 py-3 transition-colors hover:bg-surface-2/50 sm:px-4"
              >
                <p className="text-xs text-muted">{t.kpiInWork}</p>
                <p className="mt-1 text-xl font-semibold tracking-tight tabular text-text sm:text-2xl">
                  {inWork.length}
                </p>
              </a>

              <a
                href="#awaiting-client"
                className="min-w-0 px-3.5 py-3 transition-colors hover:bg-surface-2/50 sm:px-4"
              >
                <p className="text-xs text-muted">{t.kpiAwaitingClient}</p>
                <p className="mt-1 text-xl font-semibold tracking-tight tabular text-text sm:text-2xl">
                  {awaitingClient.length}
                </p>
              </a>

              <Link
                href="/finance#debtors"
                className="min-w-0 px-3.5 py-3 transition-colors hover:bg-surface-2/50 sm:px-4"
              >
                <p className="text-xs text-muted">{t.kpiAwaitingPayment}</p>
                <p className="mt-1 text-xl font-semibold tracking-tight tabular text-text sm:text-2xl">
                  {awaitingPayment.length}
                </p>
              </Link>

              <div className="min-w-0 px-3.5 py-3 sm:px-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-muted">{t.kpiReceivables}</p>
                  {totalDebtorsCount > 0 ? (
                    <Link
                      href="/finance#debtors"
                      className="whitespace-nowrap text-[11px] tabular text-muted transition-colors hover:text-accent"
                    >
                      {totalDebtorsCount} →
                    </Link>
                  ) : null}
                </div>

                {debtEntries.length === 0 ? (
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-xl font-semibold tracking-tight tabular text-muted sm:text-2xl">
                      0
                    </span>
                    <span className="text-xs text-muted">{t.kpiNoDebt}</span>
                  </div>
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
                          className="text-base font-semibold leading-tight text-text sm:text-lg"
                        />
                        {total.overdue > 0 ? (
                          <span className="text-[11px] font-medium text-danger">
                            {t.kpiOverduePrefix} <Money minor={total.overdue} currency={currency} />
                          </span>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Верхняя компактная полоса срочного (только при наличии горящих сроков / просрочек) */}
          {showUrgentBanner ? (
            <section
              className={cn(
                "overflow-hidden rounded-xl border border-border border-l-2 bg-surface shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]",
                hasOverdue ? "border-l-danger" : "border-l-warning",
              )}
            >
              <div className="flex items-center justify-between gap-2 border-b border-border/60 px-3.5 py-2">
                <h2 className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-text">
                  <AlertTriangle
                    className={cn(
                      "h-3.5 w-3.5 shrink-0",
                      hasOverdue ? "text-danger" : "text-warning",
                    )}
                  />
                  <span>{hasOverdue ? t.urgentBannerTitle : t.burningOnlyTitle}</span>
                  <span className="tabular text-muted">{urgentUniqueCount}</span>
                </h2>
              </div>

              <ul className="divide-y divide-border/50">
                {burning.map((row) => (
                  <DashboardRow
                    key={`burn-${row.project.id}`}
                    row={row}
                    meta={
                      <>
                        <DueDate iso={row.project.deadline} mode={row.project.deadlineMode} />
                        {row.billable && row.overdue ? (
                          <span className="font-medium text-danger">
                            {t.badgePaymentOverdue(pluralDays(row.overdueDays, locale))} ·{" "}
                            <Money minor={row.debtMinor} currency={row.project.currency} />
                          </span>
                        ) : null}
                      </>
                    }
                    actions={
                      row.project.status === "DELIVERY" ? (
                        <CloseProjectDialog
                          projectId={row.project.id}
                          projectTitle={row.project.title}
                          currency={row.project.currency}
                          debtMinor={row.debtMinor}
                          compact
                          compactLabel={row.debtMinor > 0 ? t.paymentButton : t.closeButton}
                        />
                      ) : row.billable && row.overdue ? (
                        <PaymentDialog
                          projects={optionsForPayment(row)}
                          defaultProjectId={row.project.id}
                          defaultCurrency={row.project.currency}
                          prefillAmount={row.debtMinor}
                          triggerLabel={t.paymentButton}
                          triggerClassName="h-6 px-2 text-[11px]"
                        />
                      ) : undefined
                    }
                  />
                ))}

                {overduePaymentOnly.map((row) => {
                  const isDelivery =
                    row.project.archivedAt == null && row.project.status === "DELIVERY";
                  return (
                    <DashboardRow
                      key={`pay-${row.project.id}`}
                      row={row}
                      inlineBadge={
                        row.project.archivedAt != null ? (
                          <span className="shrink-0 rounded border border-border bg-surface-2 px-1.5 py-px text-[10px] text-muted">
                            {dict.projectDetail.badgeCompleted}
                          </span>
                        ) : undefined
                      }
                      meta={
                        <>
                          <Money
                            minor={row.debtMinor}
                            currency={row.project.currency}
                            className="font-medium text-danger"
                          />
                          <span className="text-danger">
                            {t.badgePaymentOverdue(pluralDays(row.overdueDays, locale))}
                          </span>
                        </>
                      }
                      actions={
                        isDelivery ? (
                          <CloseProjectDialog
                            projectId={row.project.id}
                            projectTitle={row.project.title}
                            currency={row.project.currency}
                            debtMinor={row.debtMinor}
                            compact
                            compactLabel={t.paymentButton}
                          />
                        ) : (
                          <PaymentDialog
                            projects={optionsForPayment(row)}
                            defaultProjectId={row.project.id}
                            defaultCurrency={row.project.currency}
                            prefillAmount={row.debtMinor}
                            triggerLabel={t.paymentButton}
                            triggerClassName="h-6 px-2 text-[11px]"
                          />
                        )
                      }
                    />
                  );
                })}
              </ul>
            </section>
          ) : null}

          {/* Двухколоночная рабочая сетка 7 / 5: слева «Делаю я», справа «Жду от клиентов» */}
          <div className="grid min-w-0 items-start gap-4 lg:grid-cols-12">
            {/* Левая колонка: производство */}
            <div className="min-w-0 space-y-4 lg:col-span-7">
              <SectionCard id="in-work" title={t.inWorkTitle} count={inWork.length}>
                {inWork.length === 0 ? (
                  <p className="px-4 py-3.5 text-sm text-muted">{t.inWorkEmpty}</p>
                ) : (
                  <CollapsibleList limit={5} className="divide-y divide-border/50">
                    {inWork.map((row) => (
                      <DashboardRow
                        key={row.project.id}
                        row={row}
                        meta={
                          <>
                            <span className="inline-flex items-center gap-1.5 text-muted">
                              <span
                                aria-hidden="true"
                                className={cn(
                                  "h-1.5 w-1.5 shrink-0 rounded-full",
                                  STATUS_DOT_CLASS[row.project.status] ?? "bg-muted",
                                )}
                              />
                              <span>{getShortProjectStatusLabel(row.project.status, locale)}</span>
                            </span>
                            {row.project.unitsTotal ? (
                              <span className="tabular text-muted">
                                {row.project.unitsDone}/{row.project.unitsTotal}
                              </span>
                            ) : null}
                            {row.project.deadlineMode === "DATE" && row.project.deadline ? (
                              <DueDate iso={row.project.deadline} mode={row.project.deadlineMode} />
                            ) : null}
                          </>
                        }
                        actions={
                          row.project.billingType === "HOURLY" ? (
                            <QuickAddHourButton
                              projectId={row.project.id}
                              projectTitle={row.project.title}
                            />
                          ) : undefined
                        }
                      />
                    ))}
                  </CollapsibleList>
                )}
              </SectionCard>

              {readyToClose.length > 0 ? (
                <SectionCard title={t.readyToCloseTitle} count={readyToClose.length}>
                  <CollapsibleList limit={5} className="divide-y divide-border/50">
                    {readyToClose.map((row) => (
                      <DashboardRow
                        key={row.project.id}
                        row={row}
                        meta={
                          <span className="inline-flex items-center gap-1.5 text-muted">
                            <span
                              aria-hidden="true"
                              className={cn(
                                "h-1.5 w-1.5 shrink-0 rounded-full",
                                row.paidMinor > 0 || row.earnedMinor > 0
                                  ? "bg-success"
                                  : "bg-muted",
                              )}
                            />
                            {row.paidMinor > 0 ? (
                              <Money
                                minor={row.paidMinor}
                                currency={row.project.currency}
                                className="text-text/80"
                              />
                            ) : row.earnedMinor > 0 ? (
                              <span className="text-success">{dict.domain.paymentStates.PAID}</span>
                            ) : (
                              <span className="text-muted">{t.noAmountSet}</span>
                            )}
                          </span>
                        }
                        actions={
                          <CloseProjectDialog
                            projectId={row.project.id}
                            projectTitle={row.project.title}
                            currency={row.project.currency}
                            debtMinor={row.debtMinor}
                            compact
                            compactLabel={t.closeButton}
                          />
                        }
                      />
                    ))}
                  </CollapsibleList>
                </SectionCard>
              ) : null}

              {discussions.length > 0 ? (
                <SectionCard title={t.discussionsTitle} count={discussions.length}>
                  <CollapsibleList limit={5} className="divide-y divide-border/50">
                    {discussions.map((row) => (
                      <DashboardRow
                        key={row.project.id}
                        row={row}
                        meta={
                          row.project.deadlineMode === "DATE" && row.project.deadline ? (
                            <DueDate iso={row.project.deadline} mode={row.project.deadlineMode} />
                          ) : row.earnedMinor > 0 ? (
                            <Money
                              minor={row.earnedMinor}
                              currency={row.project.currency}
                              className="text-muted"
                            />
                          ) : undefined
                        }
                      />
                    ))}
                  </CollapsibleList>
                </SectionCard>
              ) : null}
            </div>

            {/* Правая колонка: жду от клиентов */}
            <div className="min-w-0 space-y-4 lg:col-span-5">
              <SectionCard
                id="awaiting-client"
                title={t.awaitingClientTitle}
                count={awaitingClient.length}
              >
                {awaitingClient.length === 0 ? (
                  <p className="px-4 py-3.5 text-sm text-muted">{t.awaitingClientEmpty}</p>
                ) : (
                  <CollapsibleList limit={5} className="divide-y divide-border/50">
                    {awaitingClient.map((row) => (
                      <DashboardRow
                        key={row.project.id}
                        row={row}
                        stackClient
                        meta={
                          <>
                            <span className="inline-flex items-center gap-1.5 text-muted">
                              <span
                                aria-hidden="true"
                                className="h-1.5 w-1.5 shrink-0 rounded-full bg-warning/85"
                              />
                              <span>{getShortProjectStatusLabel(row.project.status, locale)}</span>
                            </span>
                            {row.project.deadlineMode === "DATE" && row.project.deadline ? (
                              <DueDate iso={row.project.deadline} mode={row.project.deadlineMode} />
                            ) : null}
                          </>
                        }
                      />
                    ))}
                  </CollapsibleList>
                )}
              </SectionCard>

              <SectionCard
                title={t.awaitingPaymentTitle}
                count={awaitingPayment.length}
                headerRight={
                  <Link
                    href="/finance#debtors"
                    className="text-xs text-muted transition-colors hover:text-accent"
                  >
                    {totalDebtorsCount > 0
                      ? t.allReceivablesCount(totalDebtorsCount)
                      : t.allReceivables}
                  </Link>
                }
              >
                {awaitingPayment.length === 0 ? (
                  <p className="px-4 py-3.5 text-sm text-muted">{t.awaitingPaymentEmpty}</p>
                ) : (
                  <CollapsibleList limit={5} className="divide-y divide-border/50">
                    {awaitingPayment.map((row) => {
                      const isDelivery =
                        row.project.archivedAt == null && row.project.status === "DELIVERY";
                      return (
                        <DashboardRow
                          key={row.project.id}
                          row={row}
                          stackClient
                          inlineBadge={
                            row.project.archivedAt != null ? (
                              <span className="shrink-0 rounded border border-border bg-surface-2 px-1.5 py-px text-[10px] text-muted">
                                {dict.projectDetail.badgeCompleted}
                              </span>
                            ) : undefined
                          }
                          meta={
                            <>
                              <Money
                                minor={row.debtMinor}
                                currency={row.project.currency}
                                className={cn(
                                  "font-medium",
                                  row.overdue ? "text-danger" : "text-text",
                                )}
                              />
                              {row.overdue ? (
                                <span className="text-[11px] font-medium text-danger">
                                  +{pluralDays(row.overdueDays, locale)}
                                </span>
                              ) : null}
                            </>
                          }
                          actions={
                            isDelivery ? (
                              <CloseProjectDialog
                                projectId={row.project.id}
                                projectTitle={row.project.title}
                                currency={row.project.currency}
                                debtMinor={row.debtMinor}
                                compact
                                compactLabel={t.paymentButton}
                              />
                            ) : (
                              <PaymentDialog
                                projects={optionsForPayment(row)}
                                defaultProjectId={row.project.id}
                                defaultCurrency={row.project.currency}
                                prefillAmount={row.debtMinor}
                                triggerLabel={t.paymentButton}
                                triggerClassName="h-6 px-2 text-[11px]"
                              />
                            )
                          }
                        />
                      );
                    })}
                  </CollapsibleList>
                )}
              </SectionCard>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
