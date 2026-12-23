import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, CheckCircle2, Trash2, Wallet } from "lucide-react";
import { CloseProjectDialog } from "@/components/close-project-dialog";
import { ConfirmButton } from "@/components/confirm-button";
import { DueDate } from "@/components/due-date";
import { ExtraDialog } from "@/components/forms/extra-dialog";
import { PaymentDialog } from "@/components/forms/payment-dialog";
import { ProjectDialog } from "@/components/forms/project-dialog";
import { RevisionDialog } from "@/components/forms/revision-dialog";
import { TimeEntryDialog } from "@/components/forms/time-entry-dialog";
import { Money } from "@/components/money";
import { PaymentStateBadge } from "@/components/payment-state-badge";
import { ProjectMoreMenu } from "@/components/project-more-menu";
import { ProjectNotesCard } from "@/components/project-notes-card";
import { ProjectStatusBar } from "@/components/project-status-bar";
import { ProjectUnits } from "@/components/project-units";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { deleteExtra } from "@/lib/actions/extras";
import { deletePayment } from "@/lib/actions/payments";
import { unarchiveProject } from "@/lib/actions/projects";
import { deleteRevision } from "@/lib/actions/revisions";
import { deleteTimeEntry } from "@/lib/actions/time-entries";
import {
  getBillingTypeLabel,
  getDateModeLabel,
  getEntityTypeLabel,
  getPaymentMethodLabel,
  getProjectTypeLabel,
} from "@/lib/constants";
import {
  formatDateSmart,
  formatHours,
  pluralDays,
  pluralEntries,
  pluralExtras,
  pluralHours,
  pluralPayments,
  pluralRevisions,
} from "@/lib/dates";
import type { Payment, ProjectExtra } from "@/lib/db/schema";
import { effectiveHourlyRateMinor, taxRatePercent } from "@/lib/derived";
import { getServerDictionary } from "@/lib/i18n/server";
import { isCurrency } from "@/lib/money";
import { getClientSuggestions, getProjectDetail } from "@/lib/queries/projects";
import { buildQuery } from "@/lib/url";
import { cn } from "@/lib/utils";

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = getProjectDetail(id);
  if (!detail) notFound();

  const { locale, dict } = await getServerDictionary();
  const t = dict.projectDetail;
  const p = dict.projects;

  const {
    project,
    extras,
    payments,
    timeEntries,
    revisions,
    baseMinor,
    extrasMinor,
    earnedMinor,
    paidMinor,
    debtMinor,
    taxMinor,
    taxByCurrency,
    paymentState,
    billable,
    overdue,
    overdueDays,
    hours,
  } = detail;

  const clientSuggestions = getClientSuggestions();
  const projectOptions = [
    {
      id: project.id,
      title: project.title,
      currency: project.currency,
      earnedMinor,
      debtMinor,
      billingType: project.billingType,
      hourlyRateMinor: project.hourlyRateMinor,
    },
  ];
  const nextRound = revisions.reduce((max, revision) => Math.max(max, revision.roundNumber), 0) + 1;
  const currency = isCurrency(project.currency) ? project.currency : "RUB";
  const taxRate = taxRatePercent(project.entityType);
  const archived = project.archivedAt != null;
  const isCompleted = archived && project.archiveReason === "COMPLETED";
  const backHref = !archived
    ? "/projects"
    : isCompleted
      ? "/projects?tab=completed"
      : "/projects?tab=archive";
  const backLabel = !archived
    ? t.backToProjects
    : isCompleted
      ? t.backToCompleted
      : t.backToArchive;

  const effectiveRate =
    project.billingType === "FIXED" ? effectiveHourlyRateMinor(earnedMinor, hours) : null;
  const readyToClose = !archived && project.status === "DELIVERY" && debtMinor <= 0;
  const readyToCloseWithoutAmount = readyToClose && earnedMinor === 0 && paidMinor === 0;
  const awaitingPaymentDelivery = !archived && project.status === "DELIVERY" && debtMinor > 0;

  const deleteDetails = [
    {
      key: "earned",
      label: (
        <>
          {p.labelCost} <Money minor={earnedMinor} currency={currency} />
        </>
      ),
    },
    debtMinor > 0
      ? {
          key: "debt",
          label: (
            <>
              {p.labelDebt} <Money minor={debtMinor} currency={currency} />
            </>
          ),
        }
      : { key: "debt", label: p.noDebt, muted: true },
    payments.length > 0
      ? { key: "payments", label: `${p.labelPayments} ${pluralPayments(payments.length, locale)}` }
      : { key: "payments", label: p.noPayments, muted: true },
    extras.length > 0
      ? { key: "extras", label: `${p.labelExtras} ${pluralExtras(extras.length, locale)}` }
      : { key: "extras", label: p.noExtras, muted: true },
    timeEntries.length > 0
      ? {
          key: "hours",
          label: `${p.labelTime} ${pluralEntries(timeEntries.length, locale)} · ${pluralHours(hours, locale)}`,
        }
      : { key: "hours", label: p.noTimeEntries, muted: true },
    revisions.length > 0
      ? {
          key: "revisions",
          label: `${p.labelRevisions} ${pluralRevisions(revisions.length, locale)}`,
        }
      : { key: "revisions", label: p.noRevisions, muted: true },
  ];

  const billingLine =
    project.billingType === "HOURLY" ? (
      <>
        <Money minor={project.hourlyRateMinor ?? 0} currency={currency} />
        {`${t.effectiveRateUnit} × ${formatHours(hours, locale)} ${t.hourLabel} = `}
        <Money minor={baseMinor} currency={currency} className="font-medium" />
      </>
    ) : (
      <Money minor={project.fixedAmountMinor ?? 0} currency={currency} className="font-medium" />
    );

  function renderExtraActions(extra: ProjectExtra) {
    return (
      <>
        <ExtraDialog projectId={project.id} extra={extra} />
        <ConfirmButton
          action={deleteExtra}
          fields={{ id: extra.id, projectId: project.id }}
          label={dict.common.delete}
          title={t.extraDeleteTitle(extra.title)}
          ariaLabel={t.extraDeleteTitle(extra.title)}
          icon={<Trash2 className="h-3.5 w-3.5" />}
          iconOnly
          confirmTitle={t.extraDeleteTitle(extra.title)}
          details={[
            {
              key: "amount",
              label: (
                <>
                  {t.amountLabel} <Money minor={extra.amountMinor} currency={currency} />
                </>
              ),
            },
            {
              key: "date",
              label: `${t.dateLabel} ${formatDateSmart(extra.date, undefined, locale)}`,
              muted: true,
            },
          ]}
          destructive
          variant="ghost"
        />
      </>
    );
  }

  function renderPaymentActions(payment: Payment) {
    return (
      <>
        <PaymentDialog projects={projectOptions} projectId={project.id} payment={payment} />
        <ConfirmButton
          action={deletePayment}
          fields={{ id: payment.id, projectId: project.id }}
          label={dict.common.delete}
          title={t.paymentDeleteTitle}
          ariaLabel={t.paymentDeleteTitle}
          icon={<Trash2 className="h-3.5 w-3.5" />}
          iconOnly
          confirmTitle={t.paymentDeleteTitle}
          details={[
            {
              key: "amount",
              label: (
                <>
                  {t.amountLabel}{" "}
                  <Money
                    minor={payment.amountMinor}
                    currency={isCurrency(payment.currency) ? payment.currency : "RUB"}
                  />
                </>
              ),
            },
            {
              key: "date",
              label: `${t.dateLabel} ${formatDateSmart(payment.paidAt, undefined, locale)}`,
              muted: true,
            },
            {
              key: "debt",
              label: t.paymentDeleteDebtHint,
              muted: true,
            },
          ]}
          destructive
          variant="ghost"
          successText={t.paymentDeletedToast}
        />
      </>
    );
  }

  return (
    <div className="mx-auto max-w-6xl min-w-0 space-y-4">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1 text-sm text-muted transition-colors hover:text-text"
      >
        <ArrowLeft className="h-4 w-4" /> {backLabel}
      </Link>

      {/* Чистая шапка: название, кликабельный заказчик, только рабочие кнопки + меню «•••» */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-2 text-xl font-semibold tracking-tight">
            <span>{project.title}</span>
            {archived ? (
              isCompleted ? (
                <Badge variant="success">{t.badgeCompleted}</Badge>
              ) : (
                <Badge variant="default">{t.badgeArchived}</Badge>
              )
            ) : null}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-sm text-muted">
            {project.clientName ? (
              <Link
                href={`/projects${buildQuery({ q: project.clientName })}`}
                className="text-text/90 underline-offset-4 hover:text-accent hover:underline"
                title={p.allClientProjectsHint(project.clientName)}
              >
                {project.clientName}
              </Link>
            ) : (
              <span>{dict.common.noClient}</span>
            )}
            <span>·</span>
            <span>{getProjectTypeLabel(project.type, locale)}</span>
            <span>·</span>
            <span>{project.currency}</span>
            <span>·</span>
            <span>
              {getEntityTypeLabel(project.entityType, locale)} ({taxRate}%)
            </span>
            {project.durationMinutes ? (
              <>
                <span>·</span>
                <span>{t.durationMinutes(project.durationMinutes)}</span>
              </>
            ) : null}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ProjectDialog project={project} clientSuggestions={clientSuggestions} />
          {archived ? (
            <ConfirmButton
              action={unarchiveProject}
              fields={{ id: project.id }}
              label={t.unarchiveButton}
              variant="secondary"
              confirmTitle={t.unarchiveConfirmTitle}
              confirmText={t.unarchiveConfirmText}
              successText={t.returnedToast}
            />
          ) : (
            <CloseProjectDialog
              projectId={project.id}
              projectTitle={project.title}
              currency={currency}
              debtMinor={debtMinor}
              variant="secondary"
            />
          )}
          <ProjectMoreMenu
            projectId={project.id}
            projectTitle={project.title}
            archived={archived}
            deleteDetails={deleteDetails}
            redirectAfterDelete={backHref}
          />
        </div>
      </div>

      {/* Интерактивная 6-шаговая шкала статуса */}
      <ProjectStatusBar
        projectId={project.id}
        status={project.status}
        createdAt={project.createdAt}
        statusChangedAt={project.statusChangedAt}
        disabled={archived}
      />

      {/* Контекстная подсказка: проект на сдаче и оплачен / без суммы / ждёт оплаты */}
      {readyToClose ? (
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border border-l-2 bg-surface px-4 py-3 text-sm",
            readyToCloseWithoutAmount ? "border-l-warning" : "border-l-success",
          )}
        >
          <div className="flex items-center gap-2">
            {readyToCloseWithoutAmount ? (
              <AlertTriangle className="h-4 w-4 shrink-0 text-warning" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
            )}
            <span>
              {readyToCloseWithoutAmount ? t.readyToCloseNoAmountBanner : t.readyToCloseBanner}
            </span>
          </div>
          <CloseProjectDialog
            projectId={project.id}
            projectTitle={project.title}
            currency={currency}
            debtMinor={debtMinor}
            variant="default"
          />
        </div>
      ) : awaitingPaymentDelivery ? (
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border border-l-2 bg-surface px-4 py-3 text-sm",
            overdue ? "border-l-danger" : "border-l-accent",
          )}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Wallet className={cn("h-4 w-4 shrink-0", overdue ? "text-danger" : "text-muted")} />
            <span>
              {t.awaitingPaymentBannerPrefix}{" "}
              <Money
                minor={debtMinor}
                currency={currency}
                className={cn("font-semibold", overdue ? "text-danger" : "text-text")}
              />
            </span>
          </div>
          <CloseProjectDialog
            projectId={project.id}
            projectTitle={project.title}
            currency={currency}
            debtMinor={debtMinor}
            variant="default"
            label={t.payAndCloseAction}
          />
        </div>
      ) : null}

      {/* Двухколоночная рабочая сетка: слева Деньги (7/12), справа Производство (5/12) */}
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-12">
        <Card className="min-w-0 border-l-2 border-l-accent lg:col-span-7">
          <CardHeader className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              {t.moneyTitle}{" "}
              <PaymentStateBadge state={paymentState} overdue={overdue && billable} />
            </CardTitle>
            <div className="flex flex-wrap gap-2">
              <ExtraDialog projectId={project.id} />
              <PaymentDialog
                projects={projectOptions}
                projectId={project.id}
                prefillAmount={debtMinor > 0 ? debtMinor : undefined}
                triggerLabel={debtMinor > 0 ? t.paidButton : dict.dialogs.payment.addButton}
                triggerVariant={debtMinor > 0 && !awaitingPaymentDelivery ? "default" : "secondary"}
              />
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Главные финансовые цифры сверху */}
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-border/60 bg-surface-2 p-3 text-sm sm:grid-cols-4">
              <div>
                <p className="text-xs text-muted">{t.costTile}</p>
                <Money minor={earnedMinor} currency={project.currency} className="font-semibold" />
                {extrasMinor > 0 ? (
                  <p className="text-[11px] text-muted">{t.basePlusExtras}</p>
                ) : null}
              </div>
              <div>
                <p className="text-xs text-muted">{t.paidTile}</p>
                <Money
                  minor={paidMinor}
                  currency={project.currency}
                  className={cn("font-semibold", paidMinor > 0 ? "text-success" : "text-muted")}
                />
              </div>
              <div>
                <p className="text-xs text-muted">
                  {debtMinor < 0
                    ? earnedMinor === 0
                      ? t.advanceTile
                      : t.overpayTile
                    : debtMinor > 0 && !billable
                      ? t.remainingLabel
                      : t.debtTile}
                </p>
                <Money
                  minor={debtMinor < 0 ? Math.abs(debtMinor) : debtMinor}
                  currency={project.currency}
                  className={cn(
                    "font-semibold",
                    debtMinor < 0
                      ? "text-success"
                      : debtMinor > 0 && billable
                        ? overdue
                          ? "text-danger"
                          : "text-text"
                        : "text-muted",
                  )}
                />
              </div>
              <div>
                <p className="text-xs text-muted">{t.taxTile(taxRate)}</p>
                {taxByCurrency.length <= 1 ? (
                  <Money
                    minor={taxByCurrency[0]?.taxMinor ?? taxMinor}
                    currency={taxByCurrency[0]?.currency ?? project.currency}
                    className="font-medium"
                  />
                ) : (
                  <div className="space-y-0.5">
                    {taxByCurrency.map((item) => (
                      <Money
                        key={item.currency}
                        minor={item.taxMinor}
                        currency={item.currency}
                        className="block font-medium"
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="break-words rounded-lg border border-border px-3 py-2 text-sm">
              <span className="text-muted">
                {getBillingTypeLabel(project.billingType, locale)}:{" "}
              </span>
              {billingLine}
            </div>

            {/* Доплаты (показываем секцию только когда есть хотя бы одна доплата) */}
            {extras.length > 0 ? (
              <div className="space-y-1.5">
                <p className="text-xs font-medium tracking-wide text-muted uppercase">
                  {t.extrasHeading}
                </p>
                <div className="divide-y divide-border rounded-lg border border-border">
                  {extras.map((extra) => (
                    <div
                      key={extra.id}
                      className="group px-3 py-2.5 transition-colors hover:bg-surface-2/60"
                    >
                      <div className="flex items-start justify-between gap-2 sm:items-center">
                        <div className="min-w-0 flex-1">
                          <p className="break-words text-sm">{extra.title}</p>
                          <p className="mt-0.5 hidden break-words text-xs text-muted sm:block">
                            {formatDateSmart(extra.date, undefined, locale)}
                            {extra.note ? ` · ${extra.note}` : ""}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <Money
                            minor={extra.amountMinor}
                            currency={project.currency}
                            className="whitespace-nowrap text-sm font-medium sm:font-normal"
                          />
                          <div className="hidden items-center gap-0.5 opacity-55 transition-opacity group-hover:opacity-100 focus-within:opacity-100 sm:flex">
                            {renderExtraActions(extra)}
                          </div>
                        </div>
                      </div>

                      <div className="mt-1 flex items-center justify-between gap-2 sm:hidden">
                        <p className="min-w-0 flex-1 break-words text-xs text-muted">
                          {formatDateSmart(extra.date, undefined, locale)}
                          {extra.note ? ` · ${extra.note}` : ""}
                        </p>
                        <div className="flex shrink-0 items-center gap-0.5">
                          {renderExtraActions(extra)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Платежи */}
            <div className="space-y-1.5">
              <p className="text-xs font-medium tracking-wide text-muted uppercase">
                {t.paymentsHeading}
              </p>
              {payments.length > 0 ? (
                <div className="divide-y divide-border/60 rounded-lg border border-border/60 sm:divide-y-0 sm:border-0">
                  {payments.map((payment) => (
                    <div
                      key={payment.id}
                      className="group px-2.5 py-2 text-sm transition-colors hover:bg-surface-2/60 sm:rounded-md sm:px-2 sm:py-1.5"
                    >
                      <div className="flex items-start justify-between gap-2 sm:items-center">
                        <div className="min-w-0 flex-1">
                          <p className="text-muted">
                            <span className="tabular text-text/90">
                              {formatDateSmart(payment.paidAt, undefined, locale)}
                            </span>
                            {" · "}
                            <span>{getPaymentMethodLabel(payment.method, locale)}</span>
                          </p>
                          {payment.note ? (
                            <p className="mt-0.5 hidden break-words text-xs text-muted sm:block">
                              {payment.note}
                            </p>
                          ) : null}
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <div className="flex flex-col items-end">
                            <Money
                              minor={payment.amountMinor}
                              currency={payment.currency}
                              className="whitespace-nowrap font-medium"
                            />
                            {payment.currency !== project.currency &&
                            payment.fxRateToProject != null ? (
                              <span className="whitespace-nowrap text-xs tabular text-muted">
                                {dict.finance.fxRatePrefix} {payment.fxRateToProject} →{" "}
                                <Money
                                  minor={Math.round(payment.amountMinor * payment.fxRateToProject)}
                                  currency={currency}
                                />
                              </span>
                            ) : null}
                          </div>
                          <div className="hidden items-center gap-0.5 opacity-55 transition-opacity group-hover:opacity-100 focus-within:opacity-100 sm:flex">
                            {renderPaymentActions(payment)}
                          </div>
                        </div>
                      </div>

                      <div className="mt-1 flex items-center justify-between gap-2 sm:hidden">
                        <p className="min-w-0 flex-1 break-words text-xs text-muted">
                          {payment.note ?? ""}
                        </p>
                        <div className="flex shrink-0 items-center gap-0.5">
                          {renderPaymentActions(payment)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted">{t.paymentsEmpty}.</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Правая колонка: Сроки, Объём, Часы, Правки, Заметки */}
        <div className="min-w-0 space-y-4 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>{t.scheduleTitle}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
                <div>
                  <p className="text-xs text-muted">{t.deadlineRow}</p>
                  <div className="mt-0.5">
                    <DueDate iso={project.deadline} mode={project.deadlineMode} />
                  </div>
                </div>
                <div>
                  <p className="text-xs text-muted">{t.paymentDueRow}</p>
                  <p className="mt-0.5 text-xs">
                    {project.paymentMode === "DATE" && project.paymentDueDate ? (
                      <span
                        className={cn(
                          "tabular",
                          overdue && billable ? "font-medium text-danger" : "text-text",
                        )}
                      >
                        {formatDateSmart(project.paymentDueDate, undefined, locale)}
                        {overdue && billable ? (
                          <>
                            {" · "}
                            <span className="whitespace-nowrap">
                              {t.overdueBy(pluralDays(overdueDays, locale))}
                            </span>
                          </>
                        ) : null}
                      </span>
                    ) : project.paymentMode === "FLOATING" ? (
                      <span className="text-muted">{getDateModeLabel("FLOATING", locale)}</span>
                    ) : project.deadlineMode === "DATE" && project.deadline ? (
                      <span
                        className={cn(
                          "tabular",
                          overdue && billable ? "font-medium text-danger" : "text-muted",
                        )}
                      >
                        {t.paymentDueAsDeadline(
                          formatDateSmart(project.deadline, undefined, locale),
                        )}
                        {overdue && billable ? (
                          <>
                            {" · "}
                            <span className="whitespace-nowrap">
                              {t.overdueBy(pluralDays(overdueDays, locale))}
                            </span>
                          </>
                        ) : null}
                      </span>
                    ) : (
                      <span className="text-muted">{t.paymentDueUnknown}</span>
                    )}
                  </p>
                </div>
              </div>

              <ProjectUnits
                projectId={project.id}
                label={project.unitsLabel}
                total={project.unitsTotal}
                done={project.unitsDone}
              />
            </CardContent>
          </Card>

          {timeEntries.length === 0 ? (
            <Card>
              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="flex min-w-0 items-baseline gap-2">
                  <h2 className="text-sm font-medium text-text">{t.hoursTitle}</h2>
                  <span className="truncate text-xs text-muted">· {t.hoursEmptyShort}</span>
                </div>
                <TimeEntryDialog projects={projectOptions} projectId={project.id} />
              </div>
            </Card>
          ) : (
            <Card>
              <CardHeader className="flex items-center justify-between">
                <CardTitle>{t.hoursTitle}</CardTitle>
                <TimeEntryDialog projects={projectOptions} projectId={project.id} />
              </CardHeader>
              <CardContent>
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2 text-xs text-muted">
                  <span>
                    {t.totalHoursLabel} {pluralHours(hours, locale)}
                  </span>
                  {effectiveRate != null ? (
                    <span title={t.effectiveRateTitle}>
                      ≈ <Money minor={effectiveRate} currency={currency} />
                      {t.effectiveRateUnit}
                    </span>
                  ) : null}
                </div>

                <div className="space-y-0.5">
                  {timeEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="group flex items-start justify-between gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-surface-2/60 sm:items-center"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-muted">
                          <span className="tabular text-text/90">
                            {formatDateSmart(entry.date, undefined, locale)}
                          </span>
                          {" · "}
                          <span className="tabular font-medium text-text/90">
                            {formatHours(entry.hours, locale)} {t.hourLabel}
                          </span>
                        </p>
                        {entry.note ? (
                          <p className="mt-0.5 break-words text-xs text-muted">{entry.note}</p>
                        ) : null}
                      </div>
                      <span className="flex shrink-0 items-center gap-0.5 opacity-85 transition-opacity focus-within:opacity-100 sm:opacity-55 sm:group-hover:opacity-100">
                        <TimeEntryDialog
                          projects={projectOptions}
                          projectId={project.id}
                          entry={entry}
                        />
                        <ConfirmButton
                          action={deleteTimeEntry}
                          fields={{ id: entry.id, projectId: project.id }}
                          label={dict.common.delete}
                          title={t.timeDeleteTitle}
                          ariaLabel={t.timeDeleteTitle}
                          icon={<Trash2 className="h-3.5 w-3.5" />}
                          iconOnly
                          confirmTitle={t.timeDeleteTitle}
                          details={[
                            {
                              label: `${t.dateLabel} ${formatDateSmart(entry.date, undefined, locale)}`,
                            },
                            { label: pluralHours(entry.hours, locale), muted: true },
                          ]}
                          destructive
                          variant="ghost"
                        />
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {revisions.length === 0 ? (
            <Card>
              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="flex min-w-0 items-baseline gap-2">
                  <h2 className="text-sm font-medium text-text">{t.revisionsTitle}</h2>
                  <span className="truncate text-xs text-muted">· {t.revisionsEmptyShort}</span>
                </div>
                <RevisionDialog projectId={project.id} nextRound={nextRound} />
              </div>
            </Card>
          ) : (
            <Card>
              <CardHeader className="flex items-center justify-between">
                <CardTitle>{t.revisionsTitle}</CardTitle>
                <RevisionDialog projectId={project.id} nextRound={nextRound} />
              </CardHeader>
              <CardContent>
                <div className="space-y-0.5">
                  {revisions.map((revision) => (
                    <div
                      key={revision.id}
                      className="group flex items-start justify-between gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-surface-2/60 sm:items-center"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-muted">
                          <span className="text-text/90">
                            {t.revisionRound(revision.roundNumber)}
                          </span>
                          {" · "}
                          {revision.isPaid ? (
                            <span className="text-warning">{t.revisionPaid}</span>
                          ) : (
                            t.revisionFree
                          )}
                        </p>
                        {revision.note ? (
                          <p className="mt-0.5 break-words text-xs text-muted">{revision.note}</p>
                        ) : null}
                      </div>
                      <span className="flex shrink-0 items-center gap-0.5 opacity-85 transition-opacity focus-within:opacity-100 sm:opacity-55 sm:group-hover:opacity-100">
                        <RevisionDialog projectId={project.id} revision={revision} />
                        <ConfirmButton
                          action={deleteRevision}
                          fields={{ id: revision.id, projectId: project.id }}
                          label={dict.common.delete}
                          title={t.revisionDeleteTitle(revision.roundNumber)}
                          ariaLabel={t.revisionDeleteTitle(revision.roundNumber)}
                          icon={<Trash2 className="h-3.5 w-3.5" />}
                          iconOnly
                          confirmTitle={t.revisionDeleteTitle(revision.roundNumber)}
                          details={[
                            {
                              label: revision.isPaid ? t.paidRoundLabel : t.freeRoundLabel,
                              muted: true,
                            },
                          ]}
                          destructive
                          variant="ghost"
                        />
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <ProjectNotesCard projectId={project.id} initialNotes={project.notes} />
        </div>
      </div>
    </div>
  );
}
