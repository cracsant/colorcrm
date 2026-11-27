import Link from "next/link";
import { ArrowUpRight, CalendarDays, Trash2, X } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, Td, Th, Thead, Tr } from "@/components/ui/table";
import { AutoSubmitForm } from "@/components/auto-submit-form";
import { ConfirmButton } from "@/components/confirm-button";
import { EmptyState } from "@/components/empty-state";
import { TimeEntryDialog } from "@/components/forms/time-entry-dialog";
import { deleteTimeEntry } from "@/lib/actions/time-entries";
import { getTime } from "@/lib/queries/time";
import { getProjectOptions } from "@/lib/queries/projects";
import { currentMonthIso, pluralHours } from "@/lib/dates";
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
  const newOpen = params.new === "1";

  const { rows, totalHours, byProject } = getTime(month, projectId);
  const activeProjects = getProjectOptions("time");
  const allProjectsById = new Map(getProjectOptions("all").map((item) => [item.id, item]));
  const activeProjectIds = new Set(activeProjects.map((item) => item.id));

  const activeProjectTitle = projectId
    ? (byProject.find((item) => item.projectId === projectId)?.title ??
      allProjectsById.get(projectId)?.title ??
      "Проект")
    : null;

  return (
    <div>
      <PageHeader
        title="Часы"
        description="Журнал отработанных часов"
        actions={<TimeEntryDialog projects={activeProjects} defaultOpen={newOpen} listenGlobalOpen />}
      />

      <AutoSubmitForm
        key={`${month}:${projectId ?? ""}`}
        className="mb-4 flex flex-wrap items-end gap-2"
      >
        {projectId ? <input type="hidden" name="projectId" value={projectId} /> : null}
        <Input type="month" name="month" defaultValue={month} className="w-40" />
        <Button type="submit" variant="secondary" size="sm">
          Показать
        </Button>
      </AutoSubmitForm>

      <div className="mb-6 grid gap-3 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{projectId ? "Всего по проекту" : "Всего за период"}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular">{totalHours}</p>
            <p className="text-xs text-muted">часов</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>По проектам</CardTitle>
          </CardHeader>
          <CardContent>
            {byProject.length === 0 ? (
              <p className="text-sm text-muted">Записей пока нет.</p>
            ) : (
              <div className="space-y-1">
                {byProject.map((item) => {
                  const active = item.projectId === projectId;
                  const filterHref = active
                    ? `/time${buildQuery({ month })}`
                    : `/time${buildQuery({ month, projectId: item.projectId })}`;

                  return (
                    <div
                      key={item.projectId}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded px-1.5 py-1 text-sm",
                        active ? "bg-surface-2 text-text" : "hover:bg-surface-2/50",
                      )}
                    >
                      <Link
                        href={filterHref}
                        className={cn(
                          "min-w-0 flex-1 truncate",
                          active ? "font-medium text-accent" : "text-muted hover:text-text",
                        )}
                        title={
                          active ? "Сбросить фильтр по проекту" : "Показать записи этого проекта"
                        }
                      >
                        {item.title}
                      </Link>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="tabular font-medium">{item.hours}</span>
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
              href={`/time${buildQuery({ month })}`}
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
                <Td className="text-muted">{entry.date}</Td>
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
                <Td className="text-right tabular">{entry.hours}</Td>
                <Td className="text-muted">{entry.note ?? "—"}</Td>
                <Td className="text-right">
                  <div className="flex items-center justify-end gap-1">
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
                        { label: `Дата: ${entry.date}`, muted: true },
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
      )}
    </div>
  );
}
