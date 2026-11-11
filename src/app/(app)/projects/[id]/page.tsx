import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Money } from "@/components/money";
import { DueDate } from "@/components/due-date";
import { ProjectStatusSelect } from "@/components/project-status-select";
import { ProjectUnits } from "@/components/project-units";
import { StageList } from "@/components/stage-list";
import { ProjectDialog } from "@/components/forms/project-dialog";
import { QuoteItemDialog } from "@/components/forms/quote-item-dialog";
import { PaymentDialog } from "@/components/forms/payment-dialog";
import { TimeEntryDialog } from "@/components/forms/time-entry-dialog";
import { RevisionDialog } from "@/components/forms/revision-dialog";
import { PaymentStateBadge } from "@/components/payment-state-badge";
import { ConfirmButton } from "@/components/confirm-button";
import { getProjectDetail } from "@/lib/queries/projects";
import { deleteProject } from "@/lib/actions/projects";
import { deleteQuoteItem } from "@/lib/actions/quote-items";
import { deletePayment } from "@/lib/actions/payments";
import { deleteTimeEntry } from "@/lib/actions/time-entries";
import { deleteRevision } from "@/lib/actions/revisions";
import {
  DATE_MODE_LABEL,
  ENTITY_TYPE_LABEL,
  PAYMENT_METHOD_LABEL,
  PROJECT_TYPE_LABEL,
  QUOTE_ITEM_KIND_LABEL,
} from "@/lib/constants";
import { taxRatePercent } from "@/lib/derived";
import { formatMoney, isCurrency } from "@/lib/money";
import { cn } from "@/lib/utils";

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = getProjectDetail(id);
  if (!detail) notFound();

  const {
    project,
    stages,
    items,
    payments,
    timeEntries,
    revisions,
    contractMinor,
    paidMinor,
    debtMinor,
    taxMinor,
    paymentState,
    planDays,
    factDays,
  } = detail;

  const projectOptions = [{ id: project.id, title: project.title, currency: project.currency }];
  const nextRound = revisions.reduce((max, revision) => Math.max(max, revision.roundNumber), 0) + 1;
  const currency = isCurrency(project.currency) ? project.currency : "RUB";
  const taxRate = taxRatePercent(project.entityType);

  return (
    <div className="space-y-4">
      <Link
        href="/projects"
        className="inline-flex items-center gap-1 text-sm text-muted hover:text-text"
      >
        <ArrowLeft className="h-4 w-4" /> Проекты
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{project.title}</h1>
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
          <ProjectDialog project={project} />
          <ConfirmButton
            action={deleteProject}
            fields={{ id: project.id }}
            label="Удалить"
            confirmText="Удалить проект со сметой, платежами, сменами и правками?"
            variant="danger"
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

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            Деньги <PaymentStateBadge state={paymentState} />
          </CardTitle>
          <div className="flex gap-2">
            <QuoteItemDialog projectId={project.id} />
            <PaymentDialog projects={projectOptions} projectId={project.id} />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {items.length === 0 ? (
            <p className="text-sm text-muted">Смета пуста.</p>
          ) : (
            <div className="divide-y divide-border rounded-md border border-border">
              {items.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm">{item.title}</p>
                    <p className="text-xs text-muted">
                      {QUOTE_ITEM_KIND_LABEL[item.kind] ?? item.kind} · {item.qty} ×{" "}
                      <Money minor={item.unitPriceMinor} currency={project.currency} />
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Money minor={item.amountMinor} currency={project.currency} />
                    <QuoteItemDialog projectId={project.id} item={item} />
                    <ConfirmButton
                      action={deleteQuoteItem}
                      fields={{ id: item.id, projectId: project.id }}
                      label="×"
                      confirmText="Удалить позицию сметы?"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 rounded-md bg-surface-2 p-3 text-sm sm:grid-cols-4">
            <div>
              <p className="text-xs text-muted">Смета</p>
              <Money minor={contractMinor} currency={project.currency} className="font-medium" />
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

          {project.status === "PAID" && debtMinor > 0 ? (
            <p className="rounded-md border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">
              Статус «Оплачен», но по расчёту долг {formatMoney(debtMinor, currency)}. Проверьте
              платежи или статус.
            </p>
          ) : null}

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
                    <Money minor={payment.amountMinor} currency={payment.currency} />
                    <PaymentDialog
                      projects={projectOptions}
                      projectId={project.id}
                      payment={payment}
                    />
                    <ConfirmButton
                      action={deletePayment}
                      fields={{ id: payment.id, projectId: project.id }}
                      label="×"
                      confirmText="Удалить платёж?"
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
          <CardHeader>
            <CardTitle>Этапы</CardTitle>
          </CardHeader>
          <CardContent>
            <StageList projectId={project.id} stages={stages} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle>Смены</CardTitle>
            <TimeEntryDialog projects={projectOptions} projectId={project.id} />
          </CardHeader>
          <CardContent>
            <p className="mb-2 text-xs text-muted">
              План: {planDays} · Факт: {factDays}
            </p>
            {timeEntries.length === 0 ? (
              <p className="text-sm text-muted">Смен пока нет.</p>
            ) : (
              <div className="space-y-1">
                {timeEntries.map((entry) => (
                  <div key={entry.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate text-muted">
                      {entry.date} · {entry.days} смен{entry.note ? ` · ${entry.note}` : ""}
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
                        label="×"
                        confirmText="Удалить смену?"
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
                      {revision.amountMinor != null
                        ? ` · ${formatMoney(revision.amountMinor, currency)}`
                        : ""}
                      {revision.note ? ` · ${revision.note}` : ""}
                    </span>
                    <ConfirmButton
                      action={deleteRevision}
                      fields={{ id: revision.id, projectId: project.id }}
                      label="×"
                      confirmText="Удалить круг правок?"
                    />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Заметки</CardTitle>
          </CardHeader>
          <CardContent>
            {project.notes ? (
              <p className="whitespace-pre-wrap text-sm text-muted">{project.notes}</p>
            ) : (
              <p className="text-sm text-muted">Заметок нет.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
