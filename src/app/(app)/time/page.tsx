import Link from "next/link";
import { ArrowUpRight, CalendarDays, Trash2, X } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, Td, Th, Thead, Tr } from "@/components/ui/table";
import { ConfirmButton } from "@/components/confirm-button";
import { EmptyState } from "@/components/empty-state";
import { Money } from "@/components/money";
import { MonthSwitcher } from "@/components/month-switcher";
import { TimeEntryDialog } from "@/components/forms/time-entry-dialog";
import { deleteTimeEntry } from "@/lib/actions/time-entries";
import { getTime } from "@/lib/queries/time";
import { getProjectOptions } from "@/lib/queries/projects";
import {
  currentMonthIso,
  formatDateSmart,
  formatHours,
  formatMonthLabel,
  pluralHours,
} from "@/lib/dates";
import { buildQuery } from "@/lib/url";
import { cn } from "@/lib/utils";

export default async function TimePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawMonth = typeof params.month === "string" ? params.month : "";
  const month = /^\d{4}-\d{2}$/.test(rawMonth) ? rawMonth : currentMonthIso();
  const rawProjectId = typeof params.projectId === "string" ? params.projectId : "";
  const projectId = rawProjectId || undefined;

  const { rows, totalHours, byProject } = getTime(month, projectId);
  const activeProjects = getProjectOptions("time");
  const allProjectsById = new Map(getProjectOptions("all").map((item) => [item.id, item]));
  const activeProjectIds = new Set(activeProjects.map((item) => item.id));

  const activeProjectTitle = projectId
    ? (byProject.find((item) => item.projectId === projectId)?.title ??
      allProjectsById.get(projectId)?.title ??
      "Проект")
    : null;

  const maxProjectHours = Math.max(...byProject.map((item) => item.hours), 0);

  return (
    <div className="max-w-6xl">
      <PageHeader title="Часы" description="Журнал отработанных часов" />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium text-muted">{formatMonthLabel(month)}</span>
        <MonthSwitcher month={month} basePath="/time" extraParams={{ projectId }} />
      </div>

      <div className="mb-6 grid gap-3 md:grid-cols-12">
        <Card className="md:col-span-4">
          <CardHeader>
            <CardTitle>{projectId ? "Всего по проекту" : "Всего за период"}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold tabular">{formatHours(totalHours)}</p>
            <p className="mt-0.5 text-xs text-muted">{pluralHours(totalHours)}</p>
          </CardContent>
        </Card>

        <Card className="md:col-span-8">
          <CardHeader>
            <CardTitle>По проектам</CardTitle>
          </CardHeader>
          <CardContent>
            {byProject.length === 0 ? (
              <p className="text-sm text-muted">Записей пока нет.</p>
            ) : (
              <div className="space-y-2">
                {byProject.map((item) => {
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
                        "rounded-md px-2 py-1.5 transition-colors",
                        active ? "bg-surface-2 text-text" : "hover:bg-surface-2/50",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <Link
                          href={filterHref}
                          className={cn(
                            "min-w-0 flex-1 truncate",
                            active ? "font-medium text-accent" : "text-text/90 hover:text-accent",
                          )}
                          title={
                            active ? "Сбросить фильтр по проекту" : "Показать записи этого проекта"
                          }
                        >
                          {item.title}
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
                            {formatHours(item.hours)} ч
                          </span>
                          <Link
                            href={`/projects/${item.projectId}`}
                            className="rounded p-0.5 text-muted hover:text-accent"
                            title={`Открыть проект «${item.title}»`}
                            aria-label={`Открыть проект «${item.title}»`}
                          >
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </div>
                      <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-surface-2">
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
          <span className="text-muted">Фильтр:</span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-2 px-2.5 py-1 text-text">
            {activeProjectTitle}
            <Link
              href={`/time${buildQuery({ month: month === currentMonthIso() ? undefined : month })}`}
              aria-label="Сбросить фильтр по проекту"
              title="Сбросить фильтр"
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
          title="Часов нет"
          description={
            projectId
              ? "По выбранному проекту за этот месяц записей нет."
              : "Добавь часы — они появятся в журнале и в карточке проекта."
          }
        />
      ) : (
        <>
          <div className="space-y-2 md:hidden">
            {rows.map(({ entry, project }) => {
              const editProjects =
                activeProjectIds.has(entry.projectId) || !allProjectsById.has(entry.projectId)
                  ? activeProjects
                  : [...activeProjects, allProjectsById.get(entry.projectId)!];
              return (
                <div key={entry.id} className="rounded-lg border border-border bg-surface p-3.5">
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
                        <span className="tabular text-text/80">{formatDateSmart(entry.date)}</span>
                        {project?.clientName ? ` · ${project.clientName}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 whitespace-nowrap text-sm font-semibold tabular">
                      {pluralHours(entry.hours)}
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
                        label="Удалить"
                        title="Удалить запись часов"
                        ariaLabel="Удалить запись часов"
                        icon={<Trash2 className="h-3.5 w-3.5" />}
                        iconOnly
                        confirmTitle="Удалить запись часов?"
                        details={[
                          ...(project ? [{ label: `Проект: ${project.title}` }] : []),
                          { label: `Дата: ${formatDateSmart(entry.date)}`, muted: true },
                          { label: pluralHours(entry.hours), muted: true },
                        ]}
                        destructive
                        variant="ghost"
                        successText="Запись удалена"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden md:block">
            <Table>
              <Thead>
                <tr>
                  <Th>Дата</Th>
                  <Th>Проект</Th>
                  <Th>Заказчик</Th>
                  <Th className="text-right">Часов</Th>
                  <Th>Заметка</Th>
                  <Th className="w-20" />
                </tr>
              </Thead>
              <tbody>
                {rows.map(({ entry, project }) => (
                  <Tr key={entry.id}>
                    <Td className="whitespace-nowrap tabular text-muted">
                      {formatDateSmart(entry.date)}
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
                    <Td className="text-right tabular">{formatHours(entry.hours)}</Td>
                    <Td className="text-muted">{entry.note ?? "—"}</Td>
                    <Td className="text-right">
                      <div className="flex items-center justify-end gap-0.5 opacity-80 transition-opacity sm:opacity-45 sm:group-hover:opacity-100 focus-within:opacity-100">
                        <TimeEntryDialog
                          projects={
                            activeProjectIds.has(entry.projectId) ||
                            !allProjectsById.has(entry.projectId)
                              ? activeProjects
                              : [...activeProjects, allProjectsById.get(entry.projectId)!]
                          }
                          entry={entry}
                        />
                        <ConfirmButton
                          action={deleteTimeEntry}
                          fields={{ id: entry.id, projectId: entry.projectId }}
                          label="Удалить"
                          title="Удалить запись часов"
                          ariaLabel="Удалить запись часов"
                          icon={<Trash2 className="h-3.5 w-3.5" />}
                          iconOnly
                          confirmTitle="Удалить запись часов?"
                          details={[
                            ...(project ? [{ label: `Проект: ${project.title}` }] : []),
                            { label: `Дата: ${formatDateSmart(entry.date)}`, muted: true },
                            { label: pluralHours(entry.hours), muted: true },
                          ]}
                          destructive
                          variant="ghost"
                          successText="Запись удалена"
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
