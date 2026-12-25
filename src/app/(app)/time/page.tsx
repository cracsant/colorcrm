import Link from "next/link";
import { ArrowUpRight, CalendarDays, Trash2, X } from "lucide-react";
import { ConfirmButton } from "@/components/confirm-button";
import { EmptyState } from "@/components/empty-state";
import { TimeEntryDialog } from "@/components/forms/time-entry-dialog";
import { Money } from "@/components/money";
import { MonthSwitcher } from "@/components/month-switcher";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, Td, Th, Thead, Tr } from "@/components/ui/table";
import { deleteTimeEntry } from "@/lib/actions/time-entries";
import {
  currentMonthIso,
  formatDateSmart,
  formatHours,
  formatMonthLabel,
  parseMonthIso,
  pluralEntries,
  pluralHours,
  pluralProjects,
} from "@/lib/dates";
import { getServerDictionary } from "@/lib/i18n/server";
import { appendProjectOptionIfMissing } from "@/lib/project-options";
import { getProjectOptions } from "@/lib/queries/projects";
import { getTime } from "@/lib/queries/time";
import { buildQuery } from "@/lib/url";
import { cn } from "@/lib/utils";

export default async function TimePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale, dict } = await getServerDictionary();
  const t = dict.time;
  const pd = dict.projectDetail;

  const params = await searchParams;
  const rawMonth = typeof params.month === "string" ? params.month : "";
  const month = parseMonthIso(rawMonth) ?? currentMonthIso();
  const rawProjectId = typeof params.projectId === "string" ? params.projectId : "";
  const projectId = rawProjectId || undefined;
  const defaultEntryDate = month !== currentMonthIso() ? `${month}-01` : undefined;

  const { rows, totalHours, byProject } = getTime(month, projectId);
  const activeProjects = getProjectOptions("time");
  const allProjectsById = new Map(getProjectOptions("all").map((item) => [item.id, item]));
  const activeProjectIds = new Set(activeProjects.map((item) => item.id));

  const activeProjectTitle = projectId
    ? (byProject.find((item) => item.projectId === projectId)?.title ??
      allProjectsById.get(projectId)?.title ??
      t.colProject)
    : null;

  const maxProjectHours = Math.max(...byProject.map((item) => item.hours), 0);

  return (
    <div className="mx-auto max-w-6xl min-w-0">
      <PageHeader
        title={t.title}
        description={t.description}
        actions={
          activeProjects.length > 0 ? (
            <TimeEntryDialog
              projects={activeProjects}
              projectId={projectId}
              defaultDate={defaultEntryDate}
            />
          ) : undefined
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium capitalize text-muted">
          {formatMonthLabel(month, locale)}
        </span>
        <MonthSwitcher month={month} basePath="/time" extraParams={{ projectId }} />
      </div>

      <div className="mb-6 grid gap-3 md:grid-cols-12">
        <Card className="md:col-span-4">
          <CardHeader>
            <CardTitle>{projectId ? t.totalForProject : t.totalForPeriod}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold tracking-tight tabular">
              {formatHours(totalHours, locale)}{" "}
              <span className="text-xl font-medium text-muted">{t.hoursUnit}</span>
            </p>
            <p className="mt-1 text-xs text-muted">
              {pluralEntries(rows.length, locale)}
              {!projectId ? ` · ${pluralProjects(byProject.length, locale)}` : ""}
            </p>
          </CardContent>
        </Card>

        <Card className="md:col-span-8">
          <CardHeader>
            <CardTitle>{t.byProjectsTitle}</CardTitle>
          </CardHeader>
          <CardContent>
            {byProject.length === 0 ? (
              <p className="text-sm text-muted">{t.emptyMonthTitle}.</p>
            ) : (
              <div className="space-y-2">
                {byProject.map((item) => {
                  const displayTitle = item.title ?? t.noProject;
                  const active = item.projectId === projectId;
                  const filterHref = active
                    ? `/time${buildQuery({ month: month === currentMonthIso() ? undefined : month })}`
                    : `/time${buildQuery({ month: month === currentMonthIso() ? undefined : month, projectId: item.projectId })}`;
                  const barWidth =
                    maxProjectHours > 0
                      ? Math.max(4, Math.round((item.hours / maxProjectHours) * 100))
                      : 0;

                  return (
                    <div
                      key={item.projectId}
                      className={cn(
                        "rounded-lg px-2.5 py-1.5 transition-colors",
                        active ? "bg-surface-2 text-text" : "hover:bg-surface-2/60",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <Link
                          href={filterHref}
                          className={cn(
                            "min-w-0 flex-1 truncate",
                            active ? "font-medium text-accent" : "text-text/90 hover:text-accent",
                          )}
                          title={active ? t.resetFilterLabel : t.filterByProjectHint}
                        >
                          {displayTitle}
                        </Link>
                        <div className="flex shrink-0 items-center gap-2.5">
                          {item.hourlyEarnedMinor != null && item.currency ? (
                            <Money
                              minor={item.hourlyEarnedMinor}
                              currency={item.currency}
                              className="text-xs text-muted"
                            />
                          ) : null}
                          <span className="tabular text-sm font-medium">
                            {formatHours(item.hours, locale)} {t.hoursUnit}
                          </span>
                          <Link
                            href={`/projects/${item.projectId}`}
                            className="rounded p-0.5 text-muted hover:text-accent"
                            title={t.openProjectHint(displayTitle)}
                            aria-label={t.openProjectHint(displayTitle)}
                          >
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </div>
                      <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-surface-3">
                        <div
                          className={cn(
                            "h-full rounded-full",
                            active ? "bg-accent" : "bg-accent/55",
                          )}
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {projectId ? (
        <div className="mb-3 flex items-center gap-2 text-xs">
          <span className="text-muted">{t.filterLabel}</span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-2 px-2.5 py-1 text-text">
            {activeProjectTitle}
            <Link
              href={`/time${buildQuery({ month: month === currentMonthIso() ? undefined : month })}`}
              aria-label={t.resetFilterLabel}
              title={t.resetFilterLabel}
              className="rounded text-muted hover:text-text"
            >
              <X className="h-3.5 w-3.5" />
            </Link>
          </span>
        </div>
      ) : null}

      {rows.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title={t.emptyMonthTitle}
          description={projectId ? t.emptyFilterDesc : t.emptyMonthDescription}
          action={
            activeProjects.length > 0 ? (
              <TimeEntryDialog
                projects={activeProjects}
                projectId={projectId}
                defaultDate={defaultEntryDate}
              />
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="space-y-2.5 md:hidden">
            {rows.map(({ entry, project }) => {
              const editProjects = appendProjectOptionIfMissing(
                activeProjects,
                activeProjectIds,
                allProjectsById.get(entry.projectId),
              );
              return (
                <div
                  key={entry.id}
                  className="rounded-xl border border-border bg-surface p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      {project ? (
                        <Link
                          href={`/projects/${project.id}`}
                          className="block break-words text-sm font-medium leading-snug hover:text-accent"
                        >
                          {project.title}
                        </Link>
                      ) : (
                        <span className="text-sm font-medium text-muted">—</span>
                      )}
                      <p className="mt-0.5 text-xs text-muted">
                        <span className="tabular text-text/80">
                          {formatDateSmart(entry.date, undefined, locale)}
                        </span>
                        {project?.clientName ? ` · ${project.clientName}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 whitespace-nowrap text-sm font-semibold tabular">
                      {pluralHours(entry.hours, locale)}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-2">
                    <p className="min-w-0 flex-1 break-words text-xs text-muted">
                      {entry.note ?? ""}
                    </p>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <TimeEntryDialog projects={editProjects} entry={entry} />
                      <ConfirmButton
                        action={deleteTimeEntry}
                        fields={{ id: entry.id, projectId: entry.projectId }}
                        label={dict.common.delete}
                        title={pd.timeDeleteTitle}
                        ariaLabel={pd.timeDeleteTitle}
                        icon={<Trash2 className="h-3.5 w-3.5" />}
                        iconOnly
                        confirmTitle={pd.timeDeleteTitle}
                        details={[
                          ...(project ? [{ label: `${pd.projectLabel} ${project.title}` }] : []),
                          {
                            label: `${pd.dateLabel} ${formatDateSmart(entry.date, undefined, locale)}`,
                            muted: true,
                          },
                          { label: pluralHours(entry.hours, locale), muted: true },
                        ]}
                        destructive
                        variant="ghost"
                        successText={t.deletedToast}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden md:block">
            <Table constrainHeight={false}>
              <Thead>
                <tr>
                  <Th>{t.colDate}</Th>
                  <Th>{t.colProject}</Th>
                  <Th>{t.colClient}</Th>
                  <Th className="text-right">{t.colHours}</Th>
                  <Th>{t.colNote}</Th>
                  <Th className="w-20" />
                </tr>
              </Thead>
              <tbody>
                {rows.map(({ entry, project }) => (
                  <Tr key={entry.id}>
                    <Td className="whitespace-nowrap tabular text-muted">
                      {formatDateSmart(entry.date, undefined, locale)}
                    </Td>
                    <Td>
                      {project ? (
                        <Link href={`/projects/${project.id}`} className="hover:text-accent">
                          {project.title}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </Td>
                    <Td className="text-muted">{project?.clientName ?? "—"}</Td>
                    <Td className="text-right tabular">{formatHours(entry.hours, locale)}</Td>
                    <Td className="text-muted">{entry.note ?? "—"}</Td>
                    <Td className="text-right">
                      <div className="flex items-center justify-end gap-0.5 opacity-80 transition-opacity focus-within:opacity-100 sm:opacity-45 sm:group-hover:opacity-100">
                        <TimeEntryDialog
                          projects={appendProjectOptionIfMissing(
                            activeProjects,
                            activeProjectIds,
                            allProjectsById.get(entry.projectId),
                          )}
                          entry={entry}
                        />
                        <ConfirmButton
                          action={deleteTimeEntry}
                          fields={{ id: entry.id, projectId: entry.projectId }}
                          label={dict.common.delete}
                          title={pd.timeDeleteTitle}
                          ariaLabel={pd.timeDeleteTitle}
                          icon={<Trash2 className="h-3.5 w-3.5" />}
                          iconOnly
                          confirmTitle={pd.timeDeleteTitle}
                          details={[
                            ...(project ? [{ label: `${pd.projectLabel} ${project.title}` }] : []),
                            {
                              label: `${pd.dateLabel} ${formatDateSmart(entry.date, undefined, locale)}`,
                              muted: true,
                            },
                            { label: pluralHours(entry.hours, locale), muted: true },
                          ]}
                          destructive
                          variant="ghost"
                          successText={t.deletedToast}
                        />
                      </div>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </div>
        </>
      )}
    </div>
  );
}
