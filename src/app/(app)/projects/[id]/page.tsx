import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CloseProjectDialog } from "@/components/close-project-dialog";
import { Money } from "@/components/money";
import { DueDate } from "@/components/due-date";
import { ProjectStatusBar } from "@/components/project-status-bar";
import { ProjectMoreMenu } from "@/components/project-more-menu";
import { ProjectUnits } from "@/components/project-units";
import { ProjectNotesCard } from "@/components/project-notes-card";
import { PaymentStateBadge } from "@/components/payment-state-badge";
import { ProjectDialog } from "@/components/forms/project-dialog";
import { ExtraDialog } from "@/components/forms/extra-dialog";
import { PaymentDialog } from "@/components/forms/payment-dialog";
import { TimeEntryDialog } from "@/components/forms/time-entry-dialog";
import { RevisionDialog } from "@/components/forms/revision-dialog";
import { ConfirmButton } from "@/components/confirm-button";
import { getClientSuggestions, getProjectDetail } from "@/lib/queries/projects";
import { unarchiveProject } from "@/lib/actions/projects";
import { deleteExtra } from "@/lib/actions/extras";
import { deletePayment } from "@/lib/actions/payments";
import { deleteTimeEntry } from "@/lib/actions/time-entries";
import { deleteRevision } from "@/lib/actions/revisions";
import {
  BILLING_TYPE_LABEL,
  ENTITY_TYPE_LABEL,
  PAYMENT_METHOD_LABEL,
  PROJECT_TYPE_LABEL,
} from "@/lib/constants";
import { effectiveHourlyRateMinor, taxRatePercent } from "@/lib/derived";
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
import { isCurrency } from "@/lib/money";
import { buildQuery } from "@/lib/url";
import { cn } from "@/lib/utils";

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = getProjectDetail(id);
  if (!detail) notFound();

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
  const backLabel = !archived ? "Проекты" : isCompleted ? "Завершённые" : "Архив";

  const effectiveRate =
    project.billingType === "FIXED" ? effectiveHourlyRateMinor(earnedMinor, hours) : null;
  const readyToClose = !archived && project.status === "DELIVERY" && debtMinor <= 0;

  const deleteDetails = [
    {
      key: "earned",
      label: (
        <>
          Стоимость: <Money minor={earnedMinor} currency={currency} />
        </>
      ),
    },
    debtMinor > 0
      ? {
          key: "debt",
          label: (
            <>
              Долг: <Money minor={debtMinor} currency={currency} />
            </>
          ),
        }
      : { key: "debt", label: "Долга нет", muted: true },
    payments.length > 0
      ? { key: "payments", label: `Платежи: ${pluralPayments(payments.length)}` }
      : { key: "payments", label: "Платежей нет", muted: true },
    extras.length > 0
      ? { key: "extras", label: `Доплаты: ${pluralExtras(extras.length)}` }
      : { key: "extras", label: "Доплат нет", muted: true },
    timeEntries.length > 0
      ? {
          key: "hours",
          label: `Часы: ${pluralEntries(timeEntries.length)} · ${pluralHours(hours)}`,
        }
      : { key: "hours", label: "Часов нет", muted: true },
    revisions.length > 0
      ? { key: "revisions", label: `Правки: ${pluralRevisions(revisions.length)}` }
      : { key: "revisions", label: "Правок нет", muted: true },
  ];

  const billingLine =
    project.billingType === "HOURLY" ? (
      <>
        <Money minor={project.hourlyRateMinor ?? 0} currency={currency} />
        /ч × {formatHours(hours)} ч ={" "}
        <Money minor={baseMinor} currency={currency} className="font-medium" />
      </>
    ) : (
      <>
        Фикс{" "}
        <Money minor={project.fixedAmountMinor ?? 0} currency={currency} className="font-medium" />
      </>
    );

  return (
    <div className="max-w-6xl min-w-0 space-y-4">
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
                <Badge variant="success">Завершён</Badge>
              ) : (
                <Badge variant="default">В архиве</Badge>
              )
            ) : null}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-sm text-muted">
            {project.clientName ? (
              <Link
                href={`/projects${buildQuery({ q: project.clientName })}`}
                className="text-text/90 underline-offset-4 hover:text-accent hover:underline"
                title={`Все проекты заказчика «${project.clientName}»`}
              >
                {project.clientName}
              </Link>
            ) : (
              <span>Без заказчика</span>
            )}
            <span>·</span>
            <span>{PROJECT_TYPE_LABEL[project.type] ?? project.type}</span>
            <span>·</span>
            <span>{project.currency}</span>
            <span>·</span>
            <span>
              {ENTITY_TYPE_LABEL[project.entityType] ?? project.entityType} ({taxRate}%)
            </span>
            {project.durationMinutes ? (
              <>
                <span>·</span>
                <span>{project.durationMinutes} мин</span>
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
              label="Вернуть в работу"
              variant="secondary"
              confirmTitle="Вернуть проект в работу?"
              confirmText="Проект снова появится в списке активных."
              successText="Проект возвращён в работу"
            />
          ) : (
            <CloseProjectDialog
              projectId={project.id}
              projectTitle={project.title}
              currency={currency}
              debtMinor={debtMinor}
              variant={project.status === "DELIVERY" ? "default" : "secondary"}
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
        statusChangedAt={project.statusChangedAt}
        disabled={archived}
      />

      {/* Контекстная подсказка: проект на сдаче и оплачен */}
      {readyToClose ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border border-l-2 border-l-success bg-surface px-4 py-3 text-sm">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
            <span>Проект на этапе «Сдача» и полностью оплачен — можно закрыть.</span>
          </div>
          <CloseProjectDialog
            projectId={project.id}
            projectTitle={project.title}
            currency={currency}
            debtMinor={debtMinor}
            variant="default"
          />
        </div>
      ) : null}

      {/* Двухколоночная рабочая сетка: слева Деньги (7/12), справа Производство (5/12) */}
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-12">
        <Card className="min-w-0 border-l-2 border-l-accent lg:col-span-7">
          <CardHeader className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              Деньги <PaymentStateBadge state={paymentState} />
            </CardTitle>
            <div className="flex flex-wrap gap-2">
              <ExtraDialog projectId={project.id} />
              <PaymentDialog
                projects={projectOptions}
                projectId={project.id}
                prefillAmount={debtMinor > 0 ? debtMinor : undefined}
                triggerLabel={debtMinor > 0 ? "Оплачено" : "+ Платёж"}
                triggerVariant={debtMinor > 0 ? "default" : "secondary"}
              />
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Главные финансовые цифры сверху */}
            <div className="grid grid-cols-2 gap-3 rounded-md bg-surface-2 p-3 text-sm sm:grid-cols-4">
              <div>
                <p className="text-xs text-muted">Стоимость</p>
                <Money minor={earnedMinor} currency={project.currency} className="font-semibold" />
                {extrasMinor > 0 ? <p className="text-[11px] text-muted">база + доплаты</p> : null}
              </div>
              <div>
                <p className="text-xs text-muted">Оплачено</p>
                <Money
                  minor={paidMinor}
                  currency={project.currency}
                  className="font-semibold text-success"
                />
              </div>
              <div>
                <p className="text-xs text-muted">
                  {debtMinor < 0
                    ? earnedMinor === 0
                      ? "Аванс"
                      : "Переплата"
                    : debtMinor > 0 && !billable
                      ? "Остаток"
                      : "Долг"}
                </p>
                <Money
                  minor={debtMinor < 0 ? Math.abs(debtMinor) : debtMinor}
                  currency={project.currency}
                  className={cn(
                    "font-semibold",
                    debtMinor < 0
                      ? "text-success"
                      : debtMinor > 0 && billable
                        ? "text-danger"
                        : "text-muted",
                  )}
                />
              </div>
              <div>
                <p className="text-xs text-muted">Налог {taxRate}%</p>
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

            <div className="break-words rounded-md border border-border px-3 py-2 text-sm">
              <span className="text-muted">
                {BILLING_TYPE_LABEL[project.billingType] ?? project.billingType}:{" "}
              </span>
              {billingLine}
            </div>

            {/* Доплаты */}
            <div className="space-y-1.5">
              <p className="text-xs font-medium uppercase tracking-wide text-muted">Доплаты</p>
              {extras.length > 0 ? (
                <div className="divide-y divide-border rounded-md border border-border">
                  {extras.map((extra) => (
                    <div
                      key={extra.id}
                      className="group px-3 py-2.5 transition-colors hover:bg-surface-2/60"
                    >
                      <div className="flex items-start justify-between gap-2 sm:items-center">
                        <div className="min-w-0 flex-1">
                          <p className="break-words text-sm">{extra.title}</p>
                          <p className="mt-0.5 hidden break-words text-xs text-muted sm:block">
                            {formatDateSmart(extra.date)}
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
                            <ExtraDialog projectId={project.id} extra={extra} />
                            <ConfirmButton
                              action={deleteExtra}
                              fields={{ id: extra.id, projectId: project.id }}
                              label="Удалить"
                              title="Удалить доплату"
                              ariaLabel={`Удалить доплату «${extra.title}»`}
                              icon={<Trash2 className="h-3.5 w-3.5" />}
                              iconOnly
                              confirmTitle={`Удалить доплату «${extra.title}»?`}
                              details={[
                                {
                                  key: "amount",
                                  label: (
                                    <>
                                      Сумма: <Money minor={extra.amountMinor} currency={currency} />
                                    </>
                                  ),
                                },
                                {
                                  key: "date",
                                  label: `Дата: ${formatDateSmart(extra.date)}`,
                                  muted: true,
                                },
                              ]}
                              destructive
                              variant="ghost"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="mt-1 flex items-center justify-between gap-2 sm:hidden">
                        <p className="min-w-0 flex-1 break-words text-xs text-muted">
                          {formatDateSmart(extra.date)}
                          {extra.note ? ` · ${extra.note}` : ""}
                        </p>
                        <div className="flex shrink-0 items-center gap-0.5">
                          <ExtraDialog projectId={project.id} extra={extra} />
                          <ConfirmButton
                            action={deleteExtra}
                            fields={{ id: extra.id, projectId: project.id }}
                            label="Удалить"
                            title="Удалить доплату"
                            ariaLabel={`Удалить доплату «${extra.title}»`}
                            icon={<Trash2 className="h-3.5 w-3.5" />}
                            iconOnly
                            confirmTitle={`Удалить доплату «${extra.title}»?`}
                            details={[
                              {
                                key: "amount",
                                label: (
                                  <>
                                    Сумма: <Money minor={extra.amountMinor} currency={currency} />
                                  </>
                                ),
                              },
                              {
                                key: "date",
                                label: `Дата: ${formatDateSmart(extra.date)}`,
                                muted: true,
                              },
                            ]}
                            destructive
                            variant="ghost"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted">Доплат нет.</p>
              )}
            </div>

            {/* Платежи */}
            <div className="space-y-1.5">
              <p className="text-xs font-medium uppercase tracking-wide text-muted">Платежи</p>
              {payments.length > 0 ? (
                <div className="divide-y divide-border/60 rounded-md border border-border/60 sm:divide-y-0 sm:border-0">
                  {payments.map((payment) => (
                    <div
                      key={payment.id}
                      className="group px-2.5 py-2 text-sm transition-colors hover:bg-surface-2/60 sm:rounded-md sm:px-2 sm:py-1.5"
                    >
                      <div className="flex items-start justify-between gap-2 sm:items-center">
                        <div className="min-w-0 flex-1">
                          <p className="text-muted">
                            <span className="tabular text-text/90">
                              {formatDateSmart(payment.paidAt)}
                            </span>
                            {" · "}
                            <span>{PAYMENT_METHOD_LABEL[payment.method] ?? payment.method}</span>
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
                                курс {payment.fxRateToProject} →{" "}
                                <Money
                                  minor={Math.round(payment.amountMinor * payment.fxRateToProject)}
                                  currency={currency}
                                />
                              </span>
                            ) : null}
                          </div>
                          <div className="hidden items-center gap-0.5 opacity-55 transition-opacity group-hover:opacity-100 focus-within:opacity-100 sm:flex">
                            <PaymentDialog
                              projects={projectOptions}
                              projectId={project.id}
                              payment={payment}
                            />
                            <ConfirmButton
                              action={deletePayment}
                              fields={{ id: payment.id, projectId: project.id }}
                              label="Удалить"
                              title="Удалить платёж"
                              ariaLabel="Удалить платёж"
                              icon={<Trash2 className="h-3.5 w-3.5" />}
                              iconOnly
                              confirmTitle="Удалить платёж?"
                              details={[
                                {
                                  key: "amount",
                                  label: (
                                    <>
                                      Сумма:{" "}
                                      <Money
                                        minor={payment.amountMinor}
                                        currency={
                                          isCurrency(payment.currency) ? payment.currency : "RUB"
                                        }
                                      />
                                    </>
                                  ),
                                },
                                {
                                  key: "date",
                                  label: `Дата: ${formatDateSmart(payment.paidAt)}`,
                                  muted: true,
                                },
                                {
                                  key: "debt",
                                  label: "Долг проекта вырастет на эту сумму",
                                  muted: true,
                                },
                              ]}
                              destructive
                              variant="ghost"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="mt-1 flex items-center justify-between gap-2 sm:hidden">
                        <p className="min-w-0 flex-1 break-words text-xs text-muted">
                          {payment.note ?? ""}
                        </p>
                        <div className="flex shrink-0 items-center gap-0.5">
                          <PaymentDialog
                            projects={projectOptions}
                            projectId={project.id}
                            payment={payment}
                          />
                          <ConfirmButton
                            action={deletePayment}
                            fields={{ id: payment.id, projectId: project.id }}
                            label="Удалить"
                            title="Удалить платёж"
                            ariaLabel="Удалить платёж"
                            icon={<Trash2 className="h-3.5 w-3.5" />}
                            iconOnly
                            confirmTitle="Удалить платёж?"
                            details={[
                              {
                                key: "amount",
                                label: (
                                  <>
                                    Сумма:{" "}
                                    <Money
                                      minor={payment.amountMinor}
                                      currency={
                                        isCurrency(payment.currency) ? payment.currency : "RUB"
                                      }
                                    />
                                  </>
                                ),
                              },
                              {
                                key: "date",
                                label: `Дата: ${formatDateSmart(payment.paidAt)}`,
                                muted: true,
                              },
                              {
                                key: "debt",
                                label: "Долг проекта вырастет на эту сумму",
                                muted: true,
                              },
                            ]}
                            destructive
                            variant="ghost"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted">Платежей пока нет.</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Правая колонка: Сроки, Объём, Часы, Правки, Заметки */}
        <div className="min-w-0 space-y-4 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>Сроки и объём</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-muted">Дедлайн</p>
                  <div className="mt-0.5">
                    <DueDate iso={project.deadline} mode={project.deadlineMode} />
                  </div>
                </div>
                <div>
                  <p className="text-xs text-muted">Оплата до</p>
                  <p className="mt-0.5 text-xs">
                    {project.paymentMode === "DATE" && project.paymentDueDate ? (
                      <span
                        className={cn(
                          "tabular",
                          overdue && billable ? "font-medium text-danger" : "text-text",
                        )}
                      >
                        {formatDateSmart(project.paymentDueDate)}
                        {overdue && billable ? ` · просрочен на ${pluralDays(overdueDays)}` : ""}
                      </span>
                    ) : project.paymentMode === "FLOATING" ? (
                      <span className="text-muted">плавающий</span>
                    ) : project.deadlineMode === "DATE" && project.deadline ? (
                      <span
                        className={cn(
                          "tabular",
                          overdue && billable ? "font-medium text-danger" : "text-muted",
                        )}
                      >
                        как дедлайн ({formatDateSmart(project.deadline)})
                        {overdue && billable ? ` · просрочен на ${pluralDays(overdueDays)}` : ""}
                      </span>
                    ) : (
                      <span className="text-muted">неизвестно</span>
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

          <Card>
            <CardHeader className="flex items-center justify-between">
              <CardTitle>Часы</CardTitle>
              <TimeEntryDialog projects={projectOptions} projectId={project.id} />
            </CardHeader>
            <CardContent>
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2 text-xs text-muted">
                <span>Всего: {pluralHours(hours)}</span>
                {effectiveRate != null ? (
                  <span title="Стоимость проекта / отработанные часы">
                    ≈ <Money minor={effectiveRate} currency={currency} />
                    /ч
                  </span>
                ) : null}
              </div>

              {timeEntries.length === 0 ? (
                <p className="text-sm text-muted">Записей нет.</p>
              ) : (
                <div className="space-y-0.5">
                  {timeEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="group flex items-start justify-between gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-surface-2/60 sm:items-center"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-muted">
                          <span className="tabular text-text/90">
                            {formatDateSmart(entry.date)}
                          </span>
                          {" · "}
                          <span className="tabular font-medium text-text/90">
                            {formatHours(entry.hours)} ч
                          </span>
                        </p>
                        {entry.note ? (
                          <p className="mt-0.5 break-words text-xs text-muted">{entry.note}</p>
                        ) : null}
                      </div>
                      <span className="flex shrink-0 items-center gap-0.5 opacity-85 transition-opacity sm:opacity-55 sm:group-hover:opacity-100 focus-within:opacity-100">
                        <TimeEntryDialog
                          projects={projectOptions}
                          projectId={project.id}
                          entry={entry}
                        />
                        <ConfirmButton
                          action={deleteTimeEntry}
                          fields={{ id: entry.id, projectId: project.id }}
                          label="Удалить"
                          title="Удалить запись часов"
                          ariaLabel="Удалить запись часов"
                          icon={<Trash2 className="h-3.5 w-3.5" />}
                          iconOnly
                          confirmTitle="Удалить запись часов?"
                          details={[
                            { label: `Дата: ${formatDateSmart(entry.date)}` },
                            { label: pluralHours(entry.hours), muted: true },
                          ]}
                          destructive
                          variant="ghost"
                        />
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex items-center justify-between">
              <CardTitle>Правки</CardTitle>
              <RevisionDialog projectId={project.id} nextRound={nextRound} />
            </CardHeader>
            <CardContent>
              {revisions.length === 0 ? (
                <p className="text-sm text-muted">Кругов пока нет.</p>
              ) : (
                <div className="space-y-0.5">
                  {revisions.map((revision) => (
                    <div
                      key={revision.id}
                      className="group flex items-start justify-between gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-surface-2/60 sm:items-center"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-muted">
                          <span className="text-text/90">Круг {revision.roundNumber}</span>
                          {" · "}
                          {revision.isPaid ? (
                            <span className="text-warning">платно</span>
                          ) : (
                            "бесплатно"
                          )}
                        </p>
                        {revision.note ? (
                          <p className="mt-0.5 break-words text-xs text-muted">{revision.note}</p>
                        ) : null}
                      </div>
                      <span className="flex shrink-0 items-center gap-0.5 opacity-85 transition-opacity sm:opacity-55 sm:group-hover:opacity-100 focus-within:opacity-100">
                        <RevisionDialog projectId={project.id} revision={revision} />
                        <ConfirmButton
                          action={deleteRevision}
                          fields={{ id: revision.id, projectId: project.id }}
                          label="Удалить"
                          title="Удалить круг"
                          ariaLabel={`Удалить круг ${revision.roundNumber}`}
                          icon={<Trash2 className="h-3.5 w-3.5" />}
                          iconOnly
                          confirmTitle={`Удалить круг ${revision.roundNumber}?`}
                          details={[
                            {
                              label: revision.isPaid ? "Платный круг" : "Бесплатный круг",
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
              )}
            </CardContent>
          </Card>

          <ProjectNotesCard projectId={project.id} initialNotes={project.notes} />
        </div>
      </div>
    </div>
  );
}
