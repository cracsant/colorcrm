import { Trash2 } from "lucide-react";
import { ConfirmButton } from "@/components/confirm-button";
import { DueDate } from "@/components/due-date";
import { RevisionDialog } from "@/components/forms/revision-dialog";
import { TimeEntryDialog } from "@/components/forms/time-entry-dialog";
import { Money } from "@/components/money";
import { ProjectNotesCard } from "@/components/project-notes-card";
import { ProjectUnits } from "@/components/project-units";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { deleteRevision } from "@/lib/actions/revisions";
import { deleteTimeEntry } from "@/lib/actions/time-entries";
import { getDateModeLabel } from "@/lib/constants";
import { formatDateSmart, formatHours, pluralDays, pluralHours } from "@/lib/dates";
import type { Project, Revision, TimeEntry } from "@/lib/db/schema";
import type { Dictionary, Locale } from "@/lib/i18n/types";
import type { Currency } from "@/lib/money";
import type { ProjectOption } from "@/lib/project-options";
import { cn } from "@/lib/utils";

export function ProjectProductionColumn({
  project,
  currency,
  projectOptions,
  timeEntries,
  revisions,
  hours,
  effectiveRate,
  nextRound,
  billable,
  overdue,
  overdueDays,
  locale,
  dict,
}: {
  project: Project;
  currency: Currency;
  projectOptions: ProjectOption[];
  timeEntries: TimeEntry[];
  revisions: Revision[];
  hours: number;
  effectiveRate: number | null;
  nextRound: number;
  billable: boolean;
  overdue: boolean;
  overdueDays: number;
  locale: Locale;
  dict: Dictionary;
}) {
  const t = dict.projectDetail;

  return (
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
                    {t.paymentDueAsDeadline(formatDateSmart(project.deadline, undefined, locale))}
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
                      <span className="text-text/90">{t.revisionRound(revision.roundNumber)}</span>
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
  );
}
