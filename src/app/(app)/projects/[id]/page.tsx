import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, CheckCircle2, Wallet } from "lucide-react";
import { CloseProjectDialog } from "@/components/close-project-dialog";
import { ConfirmButton } from "@/components/confirm-button";
import { ProjectDialog } from "@/components/forms/project-dialog";
import { Money } from "@/components/money";
import { ProjectMoreMenu } from "@/components/project-more-menu";
import { ProjectStatusBar } from "@/components/project-status-bar";
import { Badge } from "@/components/ui/badge";
import { unarchiveProject } from "@/lib/actions/projects";
import { getEntityTypeLabel, getProjectTypeLabel } from "@/lib/constants";
import {
  pluralEntries,
  pluralExtras,
  pluralHours,
  pluralPayments,
  pluralRevisions,
} from "@/lib/dates";
import { effectiveHourlyRateMinor, taxRatePercent } from "@/lib/derived";
import { getServerDictionary } from "@/lib/i18n/server";
import { isCurrency } from "@/lib/money";
import { getClientSuggestions, getProjectDetail } from "@/lib/queries/projects";
import { buildQuery } from "@/lib/url";
import { cn } from "@/lib/utils";
import { ProjectMoneyCard } from "./_components/project-money-card";
import { ProjectProductionColumn } from "./_components/project-production-column";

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
  const hasDeliveryBanner = readyToClose || awaitingPaymentDelivery;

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

  return (
    <div className="mx-auto max-w-6xl min-w-0 space-y-4">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1 text-sm text-muted transition-colors hover:text-text"
      >
        <ArrowLeft className="h-4 w-4" /> {backLabel}
      </Link>

      {/* Чистая шапка: название, кликабельный заказчик, рабочие кнопки + меню «•••» */}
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
          ) : !hasDeliveryBanner ? (
            <CloseProjectDialog
              projectId={project.id}
              projectTitle={project.title}
              currency={currency}
              debtMinor={debtMinor}
              variant="secondary"
            />
          ) : null}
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

      {/* Контекстная подсказка: единственный главный CTA закрытия/оплаты на этапе «Сдача» */}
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
        <ProjectMoneyCard
          project={project}
          currency={currency}
          taxRate={taxRate}
          projectOptions={projectOptions}
          extras={extras}
          payments={payments}
          baseMinor={baseMinor}
          extrasMinor={extrasMinor}
          earnedMinor={earnedMinor}
          paidMinor={paidMinor}
          debtMinor={debtMinor}
          taxMinor={taxMinor}
          taxByCurrency={taxByCurrency}
          paymentState={paymentState}
          billable={billable}
          overdue={overdue}
          hours={hours}
          awaitingPaymentDelivery={awaitingPaymentDelivery}
          locale={locale}
          dict={dict}
        />

        <ProjectProductionColumn
          project={project}
          currency={currency}
          projectOptions={projectOptions}
          timeEntries={timeEntries}
          revisions={revisions}
          hours={hours}
          effectiveRate={effectiveRate}
          nextRound={nextRound}
          billable={billable}
          overdue={overdue}
          overdueDays={overdueDays}
          locale={locale}
          dict={dict}
        />
      </div>
    </div>
  );
}
