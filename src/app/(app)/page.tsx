import Link from "next/link";
import { AlertTriangle, CheckCircle2, Inbox, Send, Wallet } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CloseProjectDialog } from "@/components/close-project-dialog";
import { Money } from "@/components/money";
import { DueDate } from "@/components/due-date";
import { StatusAge } from "@/components/status-age";
import { StatusBadge } from "@/components/status-badge";
import { EmptyState } from "@/components/empty-state";
import { QuickAddHourButton } from "@/components/quick-add-hour";
import { PaymentDialog } from "@/components/forms/payment-dialog";
import { ProjectDialog } from "@/components/forms/project-dialog";
import { getDashboard } from "@/lib/queries/dashboard";
import {
  getClientSuggestions,
  getProjectOptions,
  type ProjectSummary,
} from "@/lib/queries/projects";
import { pluralDays } from "@/lib/dates";
import { cn } from "@/lib/utils";

function pluralProjects(count: number): string {
  const mod100 = count % 100;
  const last = count % 10;
  if (mod100 > 10 && mod100 < 20) return `${count} проектов`;
  if (last === 1) return `${count} проект`;
  if (last >= 2 && last <= 4) return `${count} проекта`;
  return `${count} проектов`;
}

function ProjectRow({
  row,
  badge,
  trailing,
  actions,
}: {
  row: ProjectSummary;
  badge?: React.ReactNode;
  trailing?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <li className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-md px-2 py-2 transition-colors hover:bg-surface-2 sm:flex-nowrap">
      <Link
        href={`/projects/${row.project.id}`}
        className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-x-3 gap-y-1.5 sm:flex-nowrap sm:items-center"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="break-words text-sm font-medium leading-snug sm:truncate">
              {row.project.title}
            </p>
            {badge}
          </div>
          <p className="mt-0.5 truncate text-xs text-muted">
            {row.project.clientName ?? "Без заказчика"}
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

export default function DashboardPage() {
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
      <PageHeader title="Сегодня" description="Что требует внимания, кто ждёт и кто должен" />

      {isEmpty ? (
        <EmptyState
          icon={CheckCircle2}
          title="Пока пусто"
          description="Добавь первый проект — здесь появится сводка по дедлайнам и долгам."
          action={
            <ProjectDialog clientSuggestions={clientSuggestions} triggerLabel="Добавить проект" />
          }
        />
      ) : (
        <div className="space-y-5">
          {/* KPI-полоса: вся картина за пару секунд (2×2 на телефоне, 4 в ряд на десктопе) */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
            <div className="min-w-0 rounded-lg border border-border bg-surface px-3.5 py-2.5 sm:px-4 sm:py-3">
              <p className="text-xs text-muted">Ждут меня</p>
              <p className="mt-1 text-2xl font-semibold tabular">{awaitingMe.length}</p>
              <p className="mt-0.5 text-xs text-muted">в работе, правках, сдаче</p>
            </div>

            <div className="min-w-0 rounded-lg border border-border bg-surface px-3.5 py-2.5 sm:px-4 sm:py-3">
              <p className="text-xs text-muted">Ждут заказчика</p>
              <p className="mt-1 text-2xl font-semibold tabular">{awaitingClient.length}</p>
              <p className="mt-0.5 text-xs text-muted">материал и проверка</p>
            </div>

            <div
              className={cn(
                "min-w-0 rounded-lg border border-border bg-surface px-3.5 py-2.5 sm:px-4 sm:py-3",
                hasOverdue
                  ? "border-l-2 border-l-danger"
                  : urgentUniqueCount > 0
                    ? "border-l-2 border-l-warning"
                    : null,
              )}
            >
              <p className="text-xs text-muted">Сроки и оплаты</p>
              <p
                className={cn(
                  "mt-1 text-2xl font-semibold tabular",
                  hasOverdue ? "text-danger" : urgentUniqueCount > 0 ? "text-warning" : "text-text",
                )}
              >
                {urgentUniqueCount}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                {hasOverdue
                  ? "есть просрочка"
                  : urgentUniqueCount > 0
                    ? "ближайшие дедлайны"
                    : "всё по графику"}
              </p>
            </div>

            <div className="min-w-0 rounded-lg border border-border bg-surface px-3.5 py-2.5 sm:px-4 sm:py-3">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <p className="text-xs text-muted">Должны мне</p>
                {totalDebtorsCount > 0 ? (
                  <Link
                    href="/finance#debtors"
                    className="whitespace-nowrap text-[11px] text-muted hover:text-accent"
                  >
                    {pluralProjects(totalDebtorsCount)} →
                  </Link>
                ) : null}
              </div>
              {debtEntries.length === 0 ? (
                <>
                  <p className="mt-1 text-2xl font-semibold tabular text-muted">0</p>
                  <p className="mt-0.5 text-xs text-muted">долгов нет</p>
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
                          просрочено <Money minor={total.overdue} currency={currency} />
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
                  {hasOverdue ? "Просрочено и горит" : "Ближайшие дедлайны"} ({urgentUniqueCount})
                </CardTitle>
              </CardHeader>
              <CardContent className="py-3">
                <ul className="space-y-0.5">
                  {burning.map((row) => (
                    <ProjectRow
                      key={`burn-${row.project.id}`}
                      row={row}
                      trailing={
                        <div className="flex flex-col items-end gap-0.5 text-right">
                          <DueDate iso={row.project.deadline} mode={row.project.deadlineMode} />
                          {row.overdue ? (
                            <span className="text-[11px] font-medium text-danger">
                              оплата просрочена на {pluralDays(row.overdueDays)} ·{" "}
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
                              triggerLabel="Оплачено"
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
                      badge={
                        row.project.archivedAt != null ? (
                          <Badge variant="default" className="text-[10px]">
                            Завершён
                          </Badge>
                        ) : undefined
                      }
                      trailing={
                        <div className="flex flex-col items-end gap-0.5 text-right">
                          <Money
                            minor={row.debtMinor}
                            currency={row.project.currency}
                            className="text-xs font-medium text-danger"
                          />
                          <span className="text-[11px] text-danger">
                            оплата просрочена на {pluralDays(row.overdueDays)}
                          </span>
                        </div>
                      }
                      actions={
                        <PaymentDialog
                          projects={optionsForPayment(row)}
                          defaultProjectId={row.project.id}
                          defaultCurrency={row.project.currency}
                          prefillAmount={row.debtMinor}
                          triggerLabel="Оплачено"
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
                  <Inbox className="h-4 w-4 text-accent" /> Ждут меня ({awaitingMe.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {awaitingMe.length === 0 ? (
                  <p className="text-sm text-muted">Ничего не ждёт — можно передохнуть.</p>
                ) : (
                  <ul className="space-y-1">
                    {awaitingMe.map((row) => (
                      <ProjectRow
                        key={row.project.id}
                        row={row}
                        trailing={
                          <div className="flex flex-col items-end gap-1 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <StatusBadge status={row.project.status} />
                              <StatusAge since={row.project.statusChangedAt} />
                            </div>
                            <div className="flex items-center gap-2 text-[11px]">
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
                                  долг{" "}
                                  <Money minor={row.debtMinor} currency={row.project.currency} />
                                </span>
                              ) : row.debtMinor < 0 ? (
                                <span className="font-medium text-success">
                                  аванс{" "}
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
                              <QuickAddHourButton projectId={row.project.id} />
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
                    <Send className="h-4 w-4 text-warning" /> Ждут заказчика (
                    {awaitingClient.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {awaitingClient.length === 0 ? (
                    <p className="text-sm text-muted">Ничего не висит на стороне заказчика.</p>
                  ) : (
                    <ul className="space-y-1">
                      {awaitingClient.map((row) => (
                        <ProjectRow
                          key={row.project.id}
                          row={row}
                          trailing={
                            <div className="flex flex-col items-end gap-0.5 whitespace-nowrap">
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
                    <Wallet className="h-4 w-4 text-accent" /> Должники ({totalDebtorsCount})
                  </CardTitle>
                  <Link href="/finance#debtors" className="text-xs text-muted hover:text-accent">
                    Вся дебиторка →
                  </Link>
                </CardHeader>
                <CardContent>
                  {topDebtors.length === 0 ? (
                    <p className="text-sm text-muted">Долгов нет.</p>
                  ) : (
                    <div className="space-y-3">
                      <ul className="space-y-1">
                        {topDebtors.map((row) => (
                          <ProjectRow
                            key={row.project.id}
                            row={row}
                            badge={
                              row.project.archivedAt != null ? (
                                <Badge variant="default" className="text-[10px]">
                                  Завершён
                                </Badge>
                              ) : undefined
                            }
                            trailing={
                              <div className="flex flex-col items-end gap-0.5 whitespace-nowrap">
                                <Money
                                  minor={row.debtMinor}
                                  currency={row.project.currency}
                                  className="text-xs font-medium text-danger"
                                />
                                {row.overdue ? (
                                  <span className="text-[11px] text-danger">
                                    +{pluralDays(row.overdueDays)}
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
                                triggerLabel="Оплачено"
                                triggerClassName="h-6 px-2 text-[11px]"
                              />
                            }
                          />
                        ))}
                      </ul>
                      <p className="text-xs text-muted">
                        Учитываются проекты от «В работе» и дальше, включая завершённые с долгом.
                      </p>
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
