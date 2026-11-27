import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CloseProjectDialog } from "@/components/close-project-dialog";
import { Money } from "@/components/money";
import { DueDate } from "@/components/due-date";
import { StatusAge } from "@/components/status-age";
import { ProjectStatusSelect } from "@/components/project-status-select";
import { ProjectUnits } from "@/components/project-units";
import { ProjectNotesCard } from "@/components/project-notes-card";
import { PaymentStateBadge } from "@/components/payment-state-badge";
import { ProjectDialog } from "@/components/forms/project-dialog";
import { ExtraDialog } from "@/components/forms/extra-dialog";
import { PaymentDialog } from "@/components/forms/payment-dialog";
import { TimeEntryDialog } from "@/components/forms/time-entry-dialog";
import { RevisionDialog } from "@/components/forms/revision-dialog";
import { ConfirmButton } from "@/components/confirm-button";
import { getProjectDetail } from "@/lib/queries/projects";
import { archiveProject, deleteProject, unarchiveProject } from "@/lib/actions/projects";
import { deleteExtra } from "@/lib/actions/extras";
import { deletePayment } from "@/lib/actions/payments";
import { deleteTimeEntry } from "@/lib/actions/time-entries";
import { deleteRevision } from "@/lib/actions/revisions";
import {
  BILLING_TYPE_LABEL,
  DATE_MODE_LABEL,
  ENTITY_TYPE_LABEL,
  PAYMENT_METHOD_LABEL,
  PROJECT_TYPE_LABEL,
} from "@/lib/constants";
import { taxRatePercent } from "@/lib/derived";
import {
  pluralEntries,
  pluralExtras,
  pluralHours,
  pluralPayments,
  pluralRevisions,
} from "@/lib/dates";
import { formatMoney, isCurrency } from "@/lib/money";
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
    paymentState,
    hours,
  } = detail;

  const projectOptions = [{ id: project.id, title: project.title, currency: project.currency }];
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

  /**
   * Что исчезнет вместе с проектом. Считаем здесь, а не в ConfirmButton:
   * у компонента нет доступа к базе, а данные уже под рукой.
   */
  const deleteDetails = [
    { label: `Стоимость: ${formatMoney(earnedMinor, currency)}` },
    debtMinor > 0
      ? { label: `Долг: ${formatMoney(debtMinor, currency)}` }
      : { label: "Долга нет", muted: true },
    payments.length > 0
      ? { label: `Платежи: ${pluralPayments(payments.length)}` }
      : { label: "Платежей нет", muted: true },
    extras.length > 0
      ? { label: `Доплаты: ${pluralExtras(extras.length)}` }
      : { label: "Доплат нет", muted: true },
    timeEntries.length > 0
      ? { label: `Часы: ${pluralEntries(timeEntries.length)} · ${pluralHours(hours)}` }
      : { label: "Часов нет", muted: true },
    revisions.length > 0
      ? { label: `Правки: ${pluralRevisions(revisions.length)}` }
      : { label: "Правок нет", muted: true },
  ];

  const billingLine =
    project.billingType === "HOURLY" ? (
      <>
        <Money minor={project.hourlyRateMinor ?? 0} currency={currency} />
        /ч × {hours} ч = <Money minor={baseMinor} currency={currency} />
      </>
    ) : (
      <>
        Фикс <Money minor={project.fixedAmountMinor ?? 0} currency={currency} />
      </>
    );

  return (
    <div className="space-y-4">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1 text-sm text-muted hover:text-text"
      >
        <ArrowLeft className="h-4 w-4" /> Проекты
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            {project.title}
            {archived ? (
              isCompleted ? (
                <Badge variant="success">Завершён</Badge>
              ) : (
                <Badge variant="default">В архиве</Badge>
              )
            ) : null}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {project.clientName ?? "Без заказчика"}
            {" · "}
            {PROJECT_TYPE_LABEL[project.type] ?? project.type}
            {" · "}
            {project.currency}
            {" · "}
            {ENTITY_TYPE_LABEL[project.entityType] ?? project.entityType}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ProjectStatusSelect projectId={project.id} status={project.status} />
          <StatusAge since={project.statusChangedAt} />
          <ProjectDialog project={project} />
          {archived ? (
            <ConfirmButton
              action={unarchiveProject}
              fields={{ id: project.id }}
              label="Вернуть в работу"
              confirmTitle="Вернуть проект в работу?"
              confirmText="Проект снова появится в списке активных."
              successText="Проект возвращён в работу"
            />
          ) : (
            <>
              <CloseProjectDialog
                projectId={project.id}
                projectTitle={project.title}
                currency={currency}
                debtMinor={debtMinor}
                variant={project.status === "DELIVERY" ? "default" : "secondary"}
              />
              <ConfirmButton
                action={archiveProject}
                fields={{ id: project.id }}
                label="В архив"
                variant="outline"
                confirmTitle="Убрать проект в архив?"
                confirmText="Проект уйдёт в архив и не попадёт в дебиторку."
                successText="Проект в архиве"
              />
            </>
          )}
          <ConfirmButton
            action={deleteProject}
            fields={{ id: project.id }}
            label="Удалить"
            confirmTitle={`Удалить «${project.title}»?`}
            confirmText="Вместе с проектом исчезнет всё перечисленное. Отменить это будет нельзя."
            details={deleteDetails}
            destructive
            redirectTo={backHref}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-sm text-muted">
        <span>
          Дедлайн: <DueDate iso={project.deadline} mode={project.deadlineMode} />
        </span>
        <span>
          Оплата до:{" "}
          {project.paymentMode === "DATE" && project.paymentDueDate ? (
            project.paymentDueDate
          ) : (
            <span className="text-xs">
              {project.paymentMode === "DATE"
                ? "как дедлайн"
                : (DATE_MODE_LABEL[project.paymentMode] ?? "—").toLowerCase()}
            </span>
          )}
        </span>
        {project.durationMinutes ? <span>Хронометраж: {project.durationMinutes} мин</span> : null}
      </div>

      {/* Главный блок карточки: акцентная полоса слева отделяет его от
          «Часов», «Правок» и «Заметок», которые равнозначны между собой. */}
      <Card className="border-l-2 border-l-accent">
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            Деньги <PaymentStateBadge state={paymentState} />
          </CardTitle>
          <div className="flex gap-2">
            <ExtraDialog projectId={project.id} />
            <PaymentDialog
              projects={projectOptions}
              projectId={project.id}
              prefillAmount={debtMinor > 0 ? debtMinor : undefined}
              triggerLabel={debtMinor > 0 ? "Оплачено" : "+ Платёж"}
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-md border border-border px-3 py-2 text-sm">
            <span className="text-muted">
              {BILLING_TYPE_LABEL[project.billingType] ?? project.billingType}:{" "}
            </span>
            {billingLine}
          </div>

          {extras.length > 0 ? (
            <div className="divide-y divide-border rounded-md border border-border">
              {extras.map((extra) => (
                <div key={extra.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm">{extra.title}</p>
                    <p className="text-xs text-muted">
                      {extra.date}
                      {extra.note ? ` · ${extra.note}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Money minor={extra.amountMinor} currency={project.currency} />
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
                        { label: `Сумма: ${formatMoney(extra.amountMinor, currency)}` },
                        { label: `Дата: ${extra.date}`, muted: true },
                      ]}
                      destructive
                      variant="ghost"
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">Доплат нет.</p>
          )}

          <div className="grid grid-cols-2 gap-3 rounded-md bg-surface-2 p-3 text-sm sm:grid-cols-4">
            <div>
              <p className="text-xs text-muted">Стоимость</p>
              <Money minor={earnedMinor} currency={project.currency} className="font-medium" />
              {extrasMinor > 0 ? <p className="text-[11px] text-muted">база + доплаты</p> : null}
            </div>
            <div>
              <p className="text-xs text-muted">Оплачено</p>
              <Money
                minor={paidMinor}
                currency={project.currency}
                className="font-medium text-success"
              />
            </div>
            <div>
              <p className="text-xs text-muted">Долг</p>
              <Money
                minor={debtMinor}
                currency={project.currency}
                className={cn("font-medium", debtMinor > 0 ? "text-danger" : "text-muted")}
              />
            </div>
            <div>
              <p className="text-xs text-muted">Налог {taxRate}%</p>
              <Money minor={taxMinor} currency={project.currency} className="font-medium" />
            </div>
          </div>

          <ProjectUnits
            projectId={project.id}
            label={project.unitsLabel}
            total={project.unitsTotal}
            done={project.unitsDone}
          />

          {payments.length > 0 ? (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted">Платежи</p>
              {payments.map((payment) => (
                <div key={payment.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="min-w-0 truncate text-muted">
                    {payment.paidAt} · {PAYMENT_METHOD_LABEL[payment.method] ?? payment.method}
                    {payment.note ? ` · ${payment.note}` : ""}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="flex flex-col items-end">
                      <Money minor={payment.amountMinor} currency={payment.currency} />
                      {payment.currency !== project.currency && payment.fxRateToProject != null ? (
                        <span className="text-xs tabular text-muted">
                          курс {payment.fxRateToProject} →{" "}
                          <Money
                            minor={Math.round(payment.amountMinor * payment.fxRateToProject)}
                            currency={currency}
                          />
                        </span>
                      ) : null}
                    </span>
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
                          label: `Сумма: ${formatMoney(payment.amountMinor, payment.currency as typeof currency)}`,
                        },
                        { label: `Дата: ${payment.paidAt}`, muted: true },
                        { label: "Долг проекта вырастет на эту сумму", muted: true },
                      ]}
                      destructive
                      variant="ghost"
                    />
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle>Часы</CardTitle>
            <TimeEntryDialog projects={projectOptions} projectId={project.id} />
          </CardHeader>
          <CardContent>
            <p className="mb-2 text-xs text-muted">Всего: {hours} ч</p>
            {timeEntries.length === 0 ? (
              <p className="text-sm text-muted">Записей нет.</p>
            ) : (
              <div className="space-y-1">
                {timeEntries.map((entry) => (
                  <div key={entry.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate text-muted">
                      {entry.date} · {entry.hours} ч{entry.note ? ` · ${entry.note}` : ""}
                    </span>
                    <span className="flex items-center gap-2">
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
                          { label: `Дата: ${entry.date}` },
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
              <div className="space-y-1">
                {revisions.map((revision) => (
                  <div
                    key={revision.id}
                    className="flex items-center justify-between gap-2 text-sm"
                  >
                    <span className="min-w-0 truncate text-muted">
                      Круг {revision.roundNumber} · {revision.isPaid ? "платно" : "бесплатно"}
                      {revision.note ? ` · ${revision.note}` : ""}
                    </span>
                    <span className="flex shrink-0 items-center gap-1">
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
  );
}
