import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { EmptyState } from "@/components/empty-state";
import { TimeEntryDialog } from "@/components/forms/time-entry-dialog";
import { getTime } from "@/lib/queries/time";
import { getProjectOptions } from "@/lib/queries/projects";
import { pluralDays, todayISO } from "@/lib/dates";

export default async function TimePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const month = typeof params.month === "string" ? params.month : todayISO().slice(0, 7);
  const newOpen = params.new === "1";

  const { rows, totalDays, byProject } = getTime(month);
  const projects = getProjectOptions();

  return (
    <div>
      <PageHeader
        title="Смены"
        description="Журнал отработанных смен"
        actions={
          <TimeEntryDialog
            key={newOpen ? "new" : "closed"}
            projects={projects}
            defaultOpen={newOpen}
          />
        }
      />

      <form method="get" className="mb-4 flex flex-wrap items-end gap-2">
        <Input type="month" name="month" defaultValue={month} className="w-40" />
        <Button type="submit" variant="secondary" size="sm">
          Показать
        </Button>
      </form>

      <div className="mb-6 grid gap-3 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Всего за период</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular">{totalDays}</p>
            <p className="text-xs text-muted">{pluralDays(totalDays)}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>По проектам</CardTitle>
          </CardHeader>
          <CardContent>
            {byProject.length === 0 ? (
              <p className="text-sm text-muted">Смен пока нет.</p>
            ) : (
              <div className="space-y-1">
                {byProject.map((item) => (
                  <div key={item.projectId} className="flex items-baseline justify-between text-sm">
                    <Link
                      href={`/projects/${item.projectId}`}
                      className="min-w-0 truncate text-muted hover:text-text"
                    >
                      {item.title}
                    </Link>
                    <span className="tabular font-medium">{item.days}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="Смен нет"
          description="Добавь смену — она появится в журнале и в карточке проекта."
        />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Дата</Th>
              <Th>Проект</Th>
              <Th>Заказчик</Th>
              <Th className="text-right">Смен</Th>
              <Th>Заметка</Th>
              <Th className="w-10" />
            </tr>
          </thead>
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
                <Td className="text-right tabular">{entry.days}</Td>
                <Td className="text-muted">{entry.note ?? "—"}</Td>
                <Td>
                  <TimeEntryDialog projects={projects} entry={entry} />
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
