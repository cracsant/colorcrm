import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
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
import { appendProjectOptionIfMissing } from "@/lib/project-options";
import { getDashboard } from "@/lib/queries/dashboard";
import {
  getClientSuggestions,
  getProjectOptions,
  type ProjectSummary,
} from "@/lib/queries/projects";
import { cn } from "@/lib/utils";
import {
  DashboardKpiStrip,
  DashboardRow,
  DashboardUrgentBanner,
  SectionCard,
} from "./_components/dashboard-sections";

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
    return appendProjectOptionIfMissing(paymentProjects, paymentProjectIds, {
      id: row.project.id,
      title: row.project.title,
      currency: row.project.currency,
      earnedMinor: row.earnedMinor,
      debtMinor: row.debtMinor,
    });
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
          <DashboardKpiStrip
            inWorkCount={inWork.length}
            awaitingClientCount={awaitingClient.length}
            awaitingPaymentCount={awaitingPayment.length}
            totalDebtorsCount={totalDebtorsCount}
            debtEntries={debtEntries}
            dict={dict}
          />

          {showUrgentBanner ? (
            <DashboardUrgentBanner
              burning={burning}
              overduePaymentOnly={overduePaymentOnly}
              hasOverdue={hasOverdue}
              urgentUniqueCount={urgentUniqueCount}
              optionsForPayment={optionsForPayment}
              locale={locale}
              dict={dict}
            />
          ) : null}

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
                id="awaiting-payment"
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
